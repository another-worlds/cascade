//! Small 3D math in `f64`: vectors as `[f64; 3]` and unit quaternions.
//!
//! Positions stay in 64-bit floats in the system frame (ADR 0003); a view
//! subtracts its camera position before it draws in 32-bit floats.

/// A vector or a point, metres (or a unit direction).
pub type V3 = [f64; 3];

pub fn add(a: V3, b: V3) -> V3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub fn sub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub fn scale(a: V3, k: f64) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
/// `a + b·k`.
pub fn mad(a: V3, b: V3, k: f64) -> V3 {
    [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
}
pub fn dot(a: V3, b: V3) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn cross(a: V3, b: V3) -> V3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub fn len(a: V3) -> f64 {
    dot(a, a).sqrt()
}
pub fn dist(a: V3, b: V3) -> f64 {
    len(sub(a, b))
}
/// The unit vector along `a`; zero stays zero.
pub fn norm(a: V3) -> V3 {
    let l = len(a);
    if l > 0.0 { scale(a, 1.0 / l) } else { a }
}
pub fn lerp(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
/// Hermite step from 0 at `e0` to 1 at `e1`.
pub fn smoothstep(e0: f64, e1: f64, x: f64) -> f64 {
    let t = ((x - e0) / (e1 - e0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// The distance from `p` to the segment `a`–`b` and the parameter (0..1) of
/// the closest point.
pub fn segment_closest(a: V3, b: V3, p: V3) -> (f64, f64) {
    let ab = sub(b, a);
    let l2 = dot(ab, ab);
    let t = if l2 > 0.0 {
        (dot(sub(p, a), ab) / l2).clamp(0.0, 1.0)
    } else {
        0.0
    };
    (dist(mad(a, ab, t), p), t)
}

/// A rotation as a unit quaternion `[w, x, y, z]`. It turns ship-local
/// vectors into system-frame vectors.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Quat(pub [f64; 4]);

impl Quat {
    pub const IDENTITY: Quat = Quat([1.0, 0.0, 0.0, 0.0]);

    /// A turn by `angle` radians about the unit `axis`.
    pub fn axis_angle(axis: V3, angle: f64) -> Quat {
        let (s, c) = (angle * 0.5).sin_cos();
        Quat([c, axis[0] * s, axis[1] * s, axis[2] * s])
    }

    pub fn compose(self, o: Quat) -> Quat {
        let [aw, ax, ay, az] = self.0;
        let [bw, bx, by, bz] = o.0;
        Quat([
            aw * bw - ax * bx - ay * by - az * bz,
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
        ])
    }

    pub fn conj(self) -> Quat {
        let [w, x, y, z] = self.0;
        Quat([w, -x, -y, -z])
    }

    pub fn normalized(self) -> Quat {
        let [w, x, y, z] = self.0;
        let l = (w * w + x * x + y * y + z * z).sqrt();
        if l > 0.0 {
            Quat([w / l, x / l, y / l, z / l])
        } else {
            Quat::IDENTITY
        }
    }

    /// Turn a local vector into the system frame.
    pub fn rotate(self, v: V3) -> V3 {
        let [w, x, y, z] = self.0;
        let u = [x, y, z];
        let t = scale(cross(u, v), 2.0);
        add(add(v, scale(t, w)), cross(u, t))
    }

    /// Turn a system-frame vector into the local frame.
    pub fn unrotate(self, v: V3) -> V3 {
        self.conj().rotate(v)
    }

    /// The rotation whose local axes are the given unit system vectors
    /// (a right-handed orthonormal basis).
    pub fn from_basis(x: V3, y: V3, z: V3) -> Quat {
        // Shepperd's method on the matrix with columns x, y, z.
        let (m00, m01, m02) = (x[0], y[0], z[0]);
        let (m10, m11, m12) = (x[1], y[1], z[1]);
        let (m20, m21, m22) = (x[2], y[2], z[2]);
        let tr = m00 + m11 + m22;
        let q = if tr > 0.0 {
            let s = (tr + 1.0).sqrt() * 2.0;
            [s / 4.0, (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s]
        } else if m00 > m11 && m00 > m22 {
            let s = (1.0 + m00 - m11 - m22).sqrt() * 2.0;
            [(m21 - m12) / s, s / 4.0, (m01 + m10) / s, (m02 + m20) / s]
        } else if m11 > m22 {
            let s = (1.0 + m11 - m00 - m22).sqrt() * 2.0;
            [(m02 - m20) / s, (m01 + m10) / s, s / 4.0, (m12 + m21) / s]
        } else {
            let s = (1.0 + m22 - m00 - m11).sqrt() * 2.0;
            [(m10 - m01) / s, (m02 + m20) / s, (m12 + m21) / s, s / 4.0]
        };
        Quat(q).normalized()
    }

    /// The rotation that looks along `forward` (local −Z) with local +Y as
    /// close to `up` as possible.
    pub fn look(forward: V3, up: V3) -> Quat {
        let z = scale(norm(forward), -1.0);
        let mut x = cross(up, z);
        if len(x) < 1e-9 {
            x = cross([1.0, 0.0, 0.0], z);
            if len(x) < 1e-9 {
                x = cross([0.0, 0.0, 1.0], z);
            }
        }
        let x = norm(x);
        let y = cross(z, x);
        Quat::from_basis(x, y, z)
    }

    /// Advance by the local angular velocity `w` (rad/s) over `dt`.
    pub fn integrate_local(self, w: V3, dt: f64) -> Quat {
        let a = len(w) * dt;
        if a <= 0.0 {
            return self;
        }
        self.compose(Quat::axis_angle(scale(w, 1.0 / len(w)), a))
            .normalized()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rotations_round_trip() {
        let q = Quat::axis_angle(norm([1.0, 2.0, 3.0]), 0.7);
        let v = [3.0, -1.0, 2.0];
        let back = q.unrotate(q.rotate(v));
        assert!(dist(back, v) < 1e-12);
        let b = Quat::from_basis(
            q.rotate([1.0, 0.0, 0.0]),
            q.rotate([0.0, 1.0, 0.0]),
            q.rotate([0.0, 0.0, 1.0]),
        );
        assert!(dist(b.rotate(v), q.rotate(v)) < 1e-9);
        let l = Quat::look([0.0, 1.0, 0.0], [1.0, 0.0, 0.0]);
        assert!(dist(l.rotate([0.0, 0.0, -1.0]), [0.0, 1.0, 0.0]) < 1e-12);
    }
}

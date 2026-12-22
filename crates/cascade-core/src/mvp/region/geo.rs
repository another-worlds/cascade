//! Where the district is on the moon. A point of the district is `[x, z]`:
//! metres on the plane that touches the settlement's ground, x east and z
//! south, carried onto the ground along the line from the moon's centre (the
//! same projection as the page's `frame.ground(x, z)`).
use super::super::math::{Quat, V3, add, cross, dot, mad, norm, scale, sub};
use super::super::places::Frame;
use super::super::terrain::{MOON, MOON_CENTER, R_M, Terrain};

#[derive(Clone, Debug, Default)]
pub struct Geo {
    /// The settlement's frame.
    pub frame: Frame,
    /// From the moon's centre to the settlement's origin, metres.
    pub r0: f64,
}

impl Geo {
    pub fn new(frame: &Frame) -> Geo {
        Geo {
            frame: frame.clone(),
            r0: super::super::math::len(sub(frame.origin, MOON_CENTER)),
        }
    }

    /// The unit direction from the moon's centre through (x, z).
    pub fn dir(&self, x: f64, z: f64) -> V3 {
        norm(sub(self.frame.to_system([x, 0.0, z]), MOON_CENTER))
    }

    /// The district coordinates under (or over) a system point.
    pub fn xz(&self, p: V3) -> [f64; 2] {
        let d = sub(p, MOON_CENTER);
        let along = dot(d, self.frame.y);
        let k = if along.abs() > 1e-6 {
            self.r0 / along
        } else {
            0.0
        };
        [dot(d, self.frame.x) * k, dot(d, self.frame.z) * k]
    }

    /// The ground's height above the moon's radius at (x, z).
    pub fn height(&self, terrain: &Terrain, x: f64, z: f64) -> f64 {
        terrain.surface_height(MOON, self.dir(x, z))
    }

    /// The system point at (x, z), `h` metres above the moon's radius.
    pub fn at_height(&self, x: f64, z: f64, h: f64) -> V3 {
        mad(MOON_CENTER, self.dir(x, z), R_M + h)
    }

    /// The system point `above` metres over the ground at (x, z).
    pub fn point(&self, terrain: &Terrain, x: f64, z: f64, above: f64) -> V3 {
        let d = self.dir(x, z);
        mad(
            MOON_CENTER,
            d,
            R_M + terrain.surface_height(MOON, d) + above,
        )
    }

    /// A system point's height above the moon's radius.
    pub fn height_of(&self, p: V3) -> f64 {
        super::super::math::len(sub(p, MOON_CENTER)) - R_M
    }

    /// The level axes at (x, z): east, up and south (right-handed: x, y, z).
    pub fn axes(&self, x: f64, z: f64) -> (V3, V3, V3) {
        let up = self.dir(x, z);
        let e = norm(sub(self.frame.x, scale(up, dot(self.frame.x, up))));
        let s = cross(e, up);
        (e, up, s)
    }

    /// The rotation of a thing that stands level at (x, z), turned by `yaw`
    /// (radians, as the body's: 0 looks along −z, + turns left).
    pub fn level(&self, x: f64, z: f64, yaw: f64) -> Quat {
        let (e, u, s) = self.axes(x, z);
        let (sn, cs) = yaw.sin_cos();
        // Local x = right, z = back.
        let right = add(scale(e, cs), scale(s, -sn));
        let back = add(scale(e, sn), scale(s, cs));
        Quat::from_basis(right, u, back)
    }

    /// The level frame at (x, z) turned by `yaw`, its origin at height `h`.
    pub fn frame_at(&self, x: f64, z: f64, h: f64, yaw: f64) -> Frame {
        let q = self.level(x, z, yaw);
        Frame {
            origin: self.at_height(x, z, h),
            x: q.rotate([1.0, 0.0, 0.0]),
            y: q.rotate([0.0, 1.0, 0.0]),
            z: q.rotate([0.0, 0.0, 1.0]),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mvp::places::Places;

    #[test]
    fn district_coordinates_come_back() {
        let places = Places::load();
        let geo = Geo::new(&places.get("settlement").unwrap().frame);
        for (x, z) in [
            (0.0, 0.0),
            (5000.0, 400.0),
            (-5200.0, 2700.0),
            (3300.0, 6750.0),
        ] {
            let p = geo.at_height(x, z, 700.0);
            let q = geo.xz(p);
            // The frame's axes are rounded to 1e-9 in the data.
            assert!((q[0] - x).abs() < 1e-3 && (q[1] - z).abs() < 1e-3, "{q:?}");
            let (e, u, s) = geo.axes(x, z);
            assert!(dot(e, u).abs() < 1e-9 && dot(s, u).abs() < 1e-9);
            // Yaw 0 looks north, +90° looks west.
            let f = geo.level(x, z, 0.0).rotate([0.0, 0.0, -1.0]);
            assert!(dot(f, s) < -0.999);
            let f = geo
                .level(x, z, std::f64::consts::FRAC_PI_2)
                .rotate([0.0, 0.0, -1.0]);
            assert!(dot(f, e) < -0.999);
        }
    }
}

//! Deterministic random numbers. The same seed always gives the same world.

const GOLDEN: u64 = 0x9E37_79B9_7F4A_7C15;

/// SplitMix64: a small, fast and well-tested generator (Steele, Lea and
/// Flood, "Fast splittable pseudorandom number generators", OOPSLA 2014).
#[derive(Clone, Debug)]
pub struct SplitMix64 {
    state: u64,
}

impl SplitMix64 {
    /// A generator that starts at `seed`.
    pub const fn new(seed: u64) -> Self {
        SplitMix64 { state: seed }
    }

    /// The next 64 random bits.
    pub fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(GOLDEN);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A whole number in `lo..=hi`, by multiply-and-shift (Lemire). The bias
    /// is too small to matter for the short ranges the core uses.
    pub fn range_i64(&mut self, lo: i64, hi: i64) -> i64 {
        debug_assert!(lo <= hi);
        let span = (i128::from(hi) - i128::from(lo) + 1) as u128;
        let offset = (u128::from(self.next_u64()) * span) >> 64;
        (i128::from(lo) + offset as i128) as i64
    }
}

/// FNV-1a hash of a string: stable on every platform and in every version.
pub fn fnv1a(text: &str) -> u64 {
    let mut hash: u64 = 0xCBF2_9CE4_8422_2325;
    for byte in text.bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01B3);
    }
    hash
}

/// The seed of a child, from the parent's seed and the child's slot key.
/// A new slot in a design does not change the seeds of the old slots.
pub fn child_seed(parent: u64, slot_key: &str) -> u64 {
    SplitMix64::new(parent ^ fnv1a(slot_key)).next_u64()
}

/// A separate stream of random numbers for one purpose. A new purpose does
/// not change the numbers of the old ones.
pub fn stream(seed: u64, purpose: &str) -> SplitMix64 {
    SplitMix64::new(seed ^ fnv1a(purpose).rotate_left(17))
}

//! Exact splits of whole numbers.

/// Split `total` into parts in proportion to `weights`, so that the parts add
/// up to `total` exactly.
///
/// This is the largest remainder (Hamilton) method. Each part first gets the
/// floor of its exact share. The units that are left go to the parts with the
/// largest remainders; a tie goes to the lower index. Transport models use
/// the same step to turn fractional trips into whole trips.
///
/// A part never exceeds the ceiling of its exact share. So, when the weights
/// are what each part holds and `total` is not more than their sum, no part
/// gives more than it holds.
///
/// Returns `None` if `total` is above zero and every weight is zero.
pub fn split_exact(total: u64, weights: &[u64]) -> Option<Vec<u64>> {
    if total == 0 {
        return Some(vec![0; weights.len()]);
    }
    let weight_sum: u128 = weights.iter().map(|&w| u128::from(w)).sum();
    if weight_sum == 0 {
        return None;
    }
    let total = u128::from(total);
    let mut parts = Vec::with_capacity(weights.len());
    let mut remainders = Vec::with_capacity(weights.len());
    let mut assigned: u128 = 0;
    for (index, &weight) in weights.iter().enumerate() {
        let exact = total * u128::from(weight);
        let part = exact / weight_sum;
        assigned += part;
        parts.push(part);
        remainders.push((exact % weight_sum, index));
    }
    let mut left = total - assigned;
    remainders.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
    for &(_, index) in &remainders {
        if left == 0 {
            break;
        }
        parts[index] += 1;
        left -= 1;
    }
    Some(parts.into_iter().map(|p| p as u64).collect())
}

#[cfg(test)]
mod tests {
    use super::split_exact;

    #[test]
    fn splits_exactly() {
        assert_eq!(split_exact(10, &[1, 1, 1]), Some(vec![4, 3, 3]));
        assert_eq!(split_exact(7, &[0, 2, 5]), Some(vec![0, 2, 5]));
        assert_eq!(split_exact(0, &[0, 0]), Some(vec![0, 0]));
        assert_eq!(split_exact(5, &[0, 0]), None);
    }
}

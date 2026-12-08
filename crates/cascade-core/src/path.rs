//! Paths address nodes from the root, for example
//! "purifier_a/brine/membrane". The empty path is the root.

/// The keys of a path, from the root down.
pub fn segments(path: &str) -> impl Iterator<Item = &str> {
    path.split('/').filter(|key| !key.is_empty())
}

/// The path of a child.
pub fn join(parent: &str, key: &str) -> String {
    if parent.is_empty() {
        key.to_owned()
    } else {
        format!("{parent}/{key}")
    }
}

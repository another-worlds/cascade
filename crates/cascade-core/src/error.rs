use crate::stock::Quantity;

/// Why the core refused an action. A refused action changes nothing.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum Error {
    #[error("the catalog is not valid: {0}")]
    InvalidCatalog(String),
    #[error("unknown kind `{0}`")]
    UnknownKind(String),
    #[error("no node at `{0}`")]
    UnknownPath(String),
    #[error("`{0}` is not visible: expand its parents first")]
    NotVisible(String),
    #[error("`{0}` is a leaf: it has no children to expand or collapse")]
    Leaf(String),
    #[error("`{0}` is already expanded")]
    AlreadyExpanded(String),
    #[error("`{0}` is already collapsed")]
    AlreadyCollapsed(String),
    #[error("`{0}` is not a leaf: its ratings come from its children")]
    NotLeaf(String),
    #[error("kind `{kind}` has no rating `{name}`")]
    UnknownRating { kind: String, name: String },
    #[error("not enough {quantity:?} at `{path}`")]
    Insufficient { path: String, quantity: Quantity },
    #[error("`{path}` cannot hold {quantity:?}")]
    CannotHold { path: String, quantity: Quantity },
    #[error("a transfer amount must not be negative")]
    NegativeAmount,
    #[error("a number is too large")]
    Overflow,
    #[error("rating `{name}` of kind `{kind}` divides by zero")]
    DivideByZero { kind: String, name: String },
    /// The world of the day refused a command; the text says why, for the
    /// player, and starts with the rule it keeps when there is one.
    #[error("{0}")]
    Refused(String),
    #[error("internal error: {0}")]
    Internal(String),
}

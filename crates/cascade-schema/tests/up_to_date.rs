use std::fs;
use std::path::Path;

#[test]
fn schema_files_are_up_to_date() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    for (relative, content) in cascade_schema::files() {
        let on_disk = fs::read_to_string(root.join(relative)).unwrap_or_default();
        assert!(
            on_disk == content,
            "{relative} is out of date: run `cargo run -p cascade-schema`"
        );
    }
}

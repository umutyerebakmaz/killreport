//! `jita_averages` on small hand-written files, compressed here the way EVE
//! Ref ships them.

use std::collections::HashMap;
use std::io::Write as _;

use bzip2::write::BzEncoder;
use bzip2::Compression;
use worker_market_history::everef::jita_averages;

fn bz2(csv: &str) -> Vec<u8> {
    let mut encoder = BzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(csv.as_bytes()).unwrap();
    encoder.finish().unwrap()
}

const HEADER: &str =
    "average,date,highest,lowest,order_count,volume,http_last_modified,region_id,type_id";

#[test]
fn reads_only_jita_rows() {
    let csv = format!(
        "{HEADER}\n\
         9.5,2025-03-10,10,9,5,100,2025-03-11T11:00:00Z,10000001,34\n\
         4.5,2025-03-10,5,4,7,200,2025-03-11T11:00:00Z,10000002,34\n\
         120.25,2025-03-10,130,110,3,40,2025-03-11T11:00:00Z,10000002,587\n\
         8,2025-03-10,9,7,2,10,2025-03-11T11:00:00Z,10000043,35\n"
    );
    assert_eq!(
        jita_averages(&bz2(&csv)).unwrap(),
        HashMap::from([(34, 4.5), (587, 120.25)])
    );
}

#[test]
fn columns_are_found_by_header_name() {
    let csv = "type_id,region_id,volume,average,date\n\
               34,10000001,100,9.5,2025-03-10\n\
               34,10000002,200,4.5,2025-03-10\n\
               587,10000002,40,120.25,2025-03-10\n";
    assert_eq!(
        jita_averages(&bz2(csv)).unwrap(),
        HashMap::from([(34, 4.5), (587, 120.25)])
    );
}

#[test]
fn empty_average_is_skipped() {
    let csv = format!(
        "{HEADER}\n\
         ,2025-03-10,5,4,7,200,2025-03-11T11:00:00Z,10000002,34\n\
         120.25,2025-03-10,130,110,3,40,2025-03-11T11:00:00Z,10000002,587\n"
    );
    assert_eq!(
        jita_averages(&bz2(&csv)).unwrap(),
        HashMap::from([(587, 120.25)])
    );
}

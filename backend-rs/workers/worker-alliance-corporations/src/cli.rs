//! Alliance corporations worker binary. Run from `backend/` so it reads the
//! same `.env` as the Node worker.

use crate::AllianceCorporationWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| AllianceCorporationWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}

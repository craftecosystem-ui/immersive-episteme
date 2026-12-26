<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../readme-kit/assets/divider-dark.svg">
  <img src="../readme-kit/assets/divider-light.svg" width="100%" alt="">
</picture>

# <img src="../readme-kit/assets/icons/cloud.svg" width="32" align="top" alt="">&nbsp; AWS resources

The AWS resources of Option A in the [runbook](RUNBOOK.md) and what they are expected to cost. No secrets and no account data: who owns the account, and its ID, are with the project lead.

## Account

| Field | Value |
|---|---|
| CLI profile | `cxa` (sign in with `aws login --profile cxa`) |
| Region for this project | `ap-south-1` (Mumbai) |

Before any command, `aws sts get-caller-identity --profile cxa` must print the account ID the lead gave you.

**The owner check in preflight.** `scripts/deploy/preflight.ts` passes `ExpectedBucketOwner` to its bucket check when this file holds a table row `Account ID` with the 12-digit number. The number is not kept in a public repository, so without that row preflight still checks the bucket but not who owns it. To run the full check, add the row to your working copy, run preflight, and take it out again before deploying.

## Expected monthly cost (on-demand, ap-south-1, AWS Price List API)

| Item | Price | Per month (730 h) |
|---|---|---|
| RDS `db.t4g.micro`, PostgreSQL, Single-AZ | USD 0.021 per instance-hour | USD 15.33 |
| RDS gp3 storage, 20 GB | USD 0.131 per GB-month | USD 2.62 |
| Public IPv4 address (publicly accessible RDS) | USD 0.005 per hour | USD 3.65 |
| RDS backup storage up to 100% of provisioned storage | free allocation; USD 0.095 per GB-month above it | USD 0 expected |
| S3 Standard (a few MB of media) | USD 0.025 per GB-month (first 50 TB) | under USD 0.01 |
| **Total** | | **about USD 21.6** |

- **Burstable instances:** RDS T4g instances can bill for CPU above their baseline. The `CPUCreditBalance` and CPU alarms watch for this.

## Resources

One is in use, seen from outside on 26 December 2026: the private S3 bucket for media in `ap-south-1`, which the live site names in its content security policy and which refuses an unsigned request (403). No RDS instance is recorded; the site was deployed on a Supabase database (see "What runs today" in the [runbook](RUNBOOK.md)).

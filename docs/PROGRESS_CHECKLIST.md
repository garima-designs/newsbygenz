# Khabar By GenZ — Progress & Operations Checklist

**Last Updated:** 2026-12-16 (IST)  
**Repository:** `https://github.com/garima-designs/newsbygenz` (`main`)  
**Production URL:** `https://khabarbygenz.in`

---

## Current Verification & Rollout Status

| Workstream | Status | Notes / Evidence |
| :--- | :--- | :--- |
| Master logo unified (`public/brand/khabar-by-genz-logo.png`) | Done | Lossless trim (`884×558`) from `public/brand/originals/black and white.png`, wired via `SITE_CONFIG` + `Logo.tsx` across header, drawer, footer, error/404 pages, admin sidebar, and admin login without borders or glow boxes. |
| Rename `Staff` / `Our Staff` → `Our Team` (`हमारी टीम`) | Done | New canonical route `/our-team`, permanent 301 redirect from `/staff` in `next.config.ts`, footer `KHABAR BY GENZ` / drawer / sitemap / About CTA / `en.json` & `hi.json` updated. |
| Official public email `hello@khabarbygenz.com` | Done | Updated in `site.config.ts`, `SiteSettingsContext.tsx`, `adminOperations.service.ts`, `seed.mjs`, live `khabar_genz_dev` settings, footer & Contact/Tips/Careers `mailto:` links (preserving private login emails and keeping `.in` domain). |
| Seven genuine journalists updated (`Our Team`) | Done | Matched existing MongoDB records via `scripts/sync-editorial-team.mjs --confirm` (Prabhat Dwivedi, Anushka Roy Choudhary, Sweta Mishra, Vanshika Khobey, Rishita Pandey, Shivam Tripathi, Ankit Rawat) with verified bios, Hindi bios, public socials, and preserved photos/articles/credentials. |
| Confirmed 6 fake test accounts removed | Done | Backup written to `backups/cleanup-users-khabar_genz_dev-2026-12-16T03-11-02`; removed `rohan@`, `kabir@`, `meera@`, `devansh@`, `sana@`, `tanya@` after verifying 0 articles/revisions/audits. |
| Permanent Author & User deletion (Super Admin RBAC) | Done | `GET`/`DELETE /api/admin/authors/[id]` & `/api/admin/users/[id]`, dependency check (`getAdminUserDeletionImpact`), mandatory ownership reassignment if articles exist, media & audit preservation, JWT `tokenVersion` session invalidation, `AccountDeleteDialog.tsx`, and automated tests. |
| MongoDB connectivity resilience (`ENOTFOUND`) | Done | IPv4 SRV hint (`family: 4`), `socketTimeoutMS`/`heartbeatFrequencyMS` bounds, disconnect/error cache reset, `withDatabaseRetry` on admin dashboard & authors/public reads, plus `src/app/(admin)/admin/error.tsx` retry boundary. |
| Additional non-roster user review | Awaiting User Confirmation | Preserved `admin@khabarbygenz.in` (`super_admin`), `amandeep` (`buildoxnova@gmail.com`), and `Staff Writer` (`pallavisengupta18@gmail.com`, inactive, 0 articles). Never auto-deleted. |
| AWS production deploy + live HTTPS verification | Blocked on Server Access & DNS | `khabarbygenz.in` resolves to `2.57.91.91` (Hostinger Parked Domain) and SSH to `43.205.218.217` returns `Permission denied (publickey)`. Pending valid EC2 SSH key/host & DNS cutover. |

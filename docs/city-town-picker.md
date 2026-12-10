# City and town picker

Institution forms share `components/institution/city-town-picker.tsx`. It reads
the bundled `data/postcode-towns.json` snapshot so the picker works without the
government API at runtime.

The picker filters towns by the selected state. `Lain-lain` switches to a free
text field for places the snapshot does not list. Map and geolocation autofill
use `lib/city-town.ts` to pick the snapshot spelling only for a clear match
within the state. Unmatched saved names stay visible and are saved unchanged
unless the user edits them.

## Data source and licence

The snapshot is generated from the postcode dataset published on
[data.gov.my](https://data.gov.my/data-catalogue/poskod) by the Malaysian
Communications and Multimedia Commission (MCMC), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- Catalogue: https://data.gov.my/data-catalogue/poskod
- CSV: https://storage.data.gov.my/dictionaries/postcodes.csv

Keep the source, publisher, catalogue URL, CSV URL, and licence fields in the
JSON snapshot when regenerating it.

## Refresh the snapshot

```sh
bun scripts/generate-postcode-towns.ts
```

The script downloads the CSV, trims state and town names, maps state labels to
`lib/institution-constants.ts` values, deduplicates by state and town, and
writes `data/postcode-towns.json`. Commit the regenerated file with any code
change that depends on new values.

## Reviewed local names

`lib/city-town.ts` holds two small reviewed lists:

- `TOWN_ADDITIONS` for recurring local names missing from the snapshot, such as
  Senawang and Batu Kawan.
- `TOWN_ALIASES` for spellings and short forms that clearly map to a snapshot
  town, such as `Bangi` to `Bandar Baru Bangi`.

Add to these only after checking the name against the local area. Everything
else should fall through to `Lain-lain`.

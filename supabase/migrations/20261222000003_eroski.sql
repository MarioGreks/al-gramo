-- Eroski: segundo supermercado con conector (scrapers/src/connectors/eroski.ts).
insert into supermarkets (slug, name) values ('eroski', 'Eroski')
on conflict (slug) do nothing;

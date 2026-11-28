-- Icono que cada persona del hogar elige para sí (un emoji). null = se muestran sus iniciales.
alter table people add column if not exists icon text
  check (icon is null or char_length(icon) between 1 and 16);

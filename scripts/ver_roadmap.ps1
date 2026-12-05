# Muestra el roadmap de origin/main desde cualquier rama.
# Sin parámetros abre el navegador; -Texto lo imprime en la terminal; -Fragmento imprime el HTML de la vista por etapas (para show_widget).
param([switch]$Texto, [switch]$Fragmento)
Set-Location (Join-Path $PSScriptRoot '..')
py -3 scripts/ver_roadmap.py $(if ($Texto) { '--texto' } elseif ($Fragmento) { '--fragmento' })

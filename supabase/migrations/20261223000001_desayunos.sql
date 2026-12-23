-- Desayunos opcionales en fin de semana (Q7): un hueco más en el menú, ordenado antes de la comida.
-- Los desayunos base van en seed/05_desayunos.sql, aparte: Postgres no deja usar un valor
-- nuevo de un enum en la misma transacción en la que se crea.

alter type meal_slot add value if not exists 'desayuno' before 'comida';

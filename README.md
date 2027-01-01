# Com va això?

Un diari personal en valencià per a l'iPhone. Tot el que s'escriu queda **només en el mòbil**. No hi ha servidor, comptes, analítiques ni res que es carregue d'altres webs.

## Instal·lar-la en l'iPhone

1. Obri l'adreça de l'app en **Safari**.
2. Toca **Compartir** i després **Afegir a la pantalla d'inici**. Si et pregunta si vols obrir-la com a app web, deixa-ho activat.
3. Obri-la sempre des de la **icona**. Safari i la icona guarden les dades per separat.
4. Repassa els quatre objectius i ja pots començar.

Cada mòbil té el seu diari. Si esborres la icona, esborres també el diari.

## La còpia de seguretat

El diari està només en el mòbil. Si el perds o esborres l'app, la còpia és l'única manera de recuperar-lo.

1. En **Ajustos → Fer o restaurar una còpia**, tria una contrasenya de 12 caràcters o més i apunta-la fora del mòbil. Sense ella, la còpia no es pot obrir.
2. Toca **Baixar la còpia**. El fitxer va a l'app Arxius, en Descàrregues. Si eixa carpeta no està en iCloud Drive, copia'l allí perquè no es perda amb el mòbil.
3. Repetix-ho cada setmana. L'app t'ho recorda.

Per a recuperar-lo, instal·la l'app, toca **Ja tinc una còpia**, tria el fitxer `.cva` i posa la contrasenya.

El fitxer va xifrat amb AES-GCM i una clau treta de la contrasenya amb PBKDF2 (600.000 voltes). El format està explicat en `src/nucli/copia.ts`.

## Què protegix i què no

- El diari es guarda en l'iPhone i no s'envia enlloc. Una política de contingut impedix que l'app parle amb cap altra web.
- L'app no té PIN ni xifratge propi: la protecció és el bloqueig de l'iPhone. Qui tinga el mòbil desbloquejat pot obrir el diari.
- Qui controle este repositori pot canviar el codi de l'app: activa la verificació en dos passos en GitHub.

## Per a treballar-hi

```
npm ci
npm run dev                # en l'ordinador
npm run prova              # guardat, còpia, dates i comptes
npm run prova:navegador    # l'app sencera, sense connexió i actualitzacions
npm run build
```

`npm run demo` fa una versió que no guarda res, per a ensenyar-la.

Abans de publicar, `.github/workflows/publica.yml` passa totes les proves. Mai s'han de pujar dades reals ni còpies `.cva`.

| On | Què |
|---|---|
| `src/nucli` | Dates, model i guardat. No sap res de les pantalles |
| `src/pantalles` | El que es veu |
| `src/sw.js` | Funcionament sense connexió i actualitzacions amb permís |
| `src/dades`, `src/dibuixos` | Sorpreses, colors i quadres |

Lletres: Bricolage Grotesque i Figtree, amb llicència OFL (`public/llicencies`).

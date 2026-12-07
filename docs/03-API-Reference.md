# 03 | REST API reference

Base URL: `http://localhost:5000/api` for direct local testing; browser uses relative `/api`. JSON request bodies; all mutations require `Origin: http://localhost:5173` (or configured APP_ORIGIN). Authenticated requests use the `pastry_session` HTTP-only cookie, not a bearer token. Postman cookie jar should remain enabled. Dates: YYYY-MM-DD, Sri Lanka business day. Responses are JSON unless noted; errors generally `{ "error": "message" }`.

Access: P = public, U = signed-in active user, A = administrator, C = clerk. Public does not mean exempt from origin checking/rate limits. IDs are positive integers. All examples use placeholders or illustrative IDs.

| Method and path (relative to /api) | Access | Request / response |
|---|---|---|
| GET /health | P | Database SELECT 1; readiness message |
| POST /auth/login | P | email, password, remember? (boolean); safe user + cookie |
| POST /auth/signup | P | name, email, password, code; invited clerk + cookie |
| GET /auth/me | U | safe user: id, name, email, role, outlet |
| POST /auth/logout | P | clears cookie; {ok:true} |
| POST /auth/forgot | P | email; generic response |
| POST /auth/reset | P | token (64 hex chars), password; {ok:true}, invalidates sessions |
| GET /auth/providers | P | {google:boolean} |
| POST /auth/google/start | P | intent login/signup, code for signup; {url} |
| POST /auth/google/link | U | intent link; {url} |
| GET /auth/google/callback | P | Google code/state or error; browser redirect, signed OAuth state checked |
| GET /users | A | Safe employee list, googleLinked, dates, isActive |
| PATCH /users/:id | A | name?, outlet?, isActive?; clerk only, strict body |
| POST /users/:id/reset | A | send reset to active clerk; {ok:true} |
| GET /invitations | A | invitation metadata, not token hash |
| POST /invitations | A | email, outlet, send?; {code,sent}, show code once |
| POST /invitations/:id/revoke | A | revoke current invitation |
| GET /audit-logs | A | before?, entity?; {rows,next}, 50/page |
| GET /materials | A | list materials |
| PUT /materials | A | {rows:[{id?,name,price,unit}],remove:[id]} ; updated list |
| GET /recipes | U | admin full recipe/cost; clerk id/name only |
| POST /recipes | A | {name,ingredients:[{materialId,quantity,unit}]} ; saved recipe/cost |
| PUT /recipes/:id | A | same body; replace ingredients |
| DELETE /recipes/:id | A | protected by order/production references |
| GET /orders | U | latest 500, clerk restricted to own outlet |
| POST /orders | C | {items:[{recipeId,quantity}]} ; pending order with saved snapshot |
| PATCH /orders/:id/status | A | {status,expectedStatus}; updated order |
| GET /orders/:id/adjusted/:recipeId | A | one immutable adjusted recipe |
| GET /orders/:id/adjusted | A | all adjusted recipes in order |
| GET /production | A | latest 500 active entries |
| GET /production/deleted | A | latest 500 archived entries |
| PUT /production | A | array of {id?,recipeId,date,outlet,produced,wasted,reason?}; {ok:true} |
| DELETE /production/:id | A | {reason}; archive, {ok:true} |
| POST /production/:id/restore | A | restore, {ok:true} |
| GET /reports | A | from, to; grouped id,name,produced,wasted,productionCost,wastageCost |
| GET /dashboard | U | today, orders; admin additionally production, materialCount |
| GET /search | U | q; scoped array of {label,path} |
| GET /notifications | U | before?; {rows,unread,next}, 30/page |
| POST /notifications/read | U | {ids:[id]} (1–30); scoped readAt update |

`GET /` (outside /api) returns a plain-text service greeting. No additional business route is implied by this reference.

## Example requests
Login: `POST /auth/login` with `{"email":"employee@example.com","password":"LOCAL_ONLY_PASSWORD","remember":false}`. Use your own credentials privately. Password signup: `{"name":"Example clerk","email":"employee@example.com","password":"LOCAL_ONLY_PASSWORD","code":"EMAIL_INVITATION_CODE"}`.

Order: `POST /orders` with `{"items":[{"recipeId":1,"quantity":100}]}`; outlet and date derived on server. Admin status: `PATCH /orders/1/status` with `{"status":"CONFIRMED","expectedStatus":"PENDING"}`. A stale expectedStatus yields 409, even if the requested status would otherwise be legal.

Material: `PUT /materials` with `{"rows":[{"name":"Test flour","price":200,"unit":"KG"}],"remove":[]}`. Recipe: `POST /recipes` with `{"name":"Test pastry","ingredients":[{"materialId":1,"quantity":50,"unit":"G"}]}`. Production: `PUT /production` with `[{"recipeId":1,"date":"2026-12-07","outlet":1,"produced":100,"wasted":5,"reason":"Test entry"}]`. Archive: `DELETE /production/1` with `{"reason":"Incorrect test entry"}`. Report: `GET /reports?from=2026-12-01&to=2026-12-31`.

Adjusted snapshot response fields: recipeId, name, quantity, snapshotSource, snapshotCapturedAt, unitCost (decimal string), estimatedCost (decimal string), ingredients [{id,name,quantity,unit,estimatedCost}]. The API does not stream CSV or PDF files; browser generates them.

## Status and validation
200 success (including unchanged status); 400 malformed/invalid input; 401 invalid/missing session or login; 403 role/origin/invitation violation; 404 missing record or route; 409 conflict or Prisma known request error; 429 rate limited; 502 reset delivery failure; 503 unconfigured Google; 500 unexpected errors. OAuth callback redirects rather than returning the ordinary JSON error shape. Inaccessible notification IDs are ignored, not disclosed; read endpoint returns ok. Authentication rate limits use a 15-minute window: login 25, signup 10, forgot 5, reset 10, Google start/callback 25, link 10. Invitation issue 20 and admin reset 10.

Recipe unit compatibility: KG accepts KG/G, LITER accepts LITER/ML, UNIT accepts UNIT. Order items 1–100 distinct recipes, each quantity 1–100000. Production batch 1–200 rows; quantities 0–1000000, waste ≤ produced; archive reason 3–240 characters. Reports validate real calendar dates. See `server.ts` for all exact field limits.

Source: `backend/src/server.ts`, `notifications.ts`, `order-snapshots.ts`; imported Postman QA definitions under `postman/collections/`.

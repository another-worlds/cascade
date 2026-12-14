# Glossary

Words of the vision doc (Russian) and their names in the code.

| Vision doc | Code | Meaning |
| --- | --- | --- |
| каскад | the world tree | Every thing is a signature for the level above and a whole system for the level below |
| паспорт, подпись | `Passport` | What a thing holds and can do, as the level above sees it |
| свернуть / развернуть | `collapse` / `expand` | Keep only the passport in memory / bring the children back |
| сохраняемые величины | `Stock`: `dry_g`, `water_g`, `energy_j` | Quantities that collapse and expand never make or destroy |
| журнал фактов | `World::journal`, `Fact` | Every accepted change, in order |
| зерно | `seed` | Makes the same untouched detail again on each expand |
| увиденное — факт, невиданное — оценка | `saved` / regenerated children | Changed detail is saved; untouched detail comes again from the seed |
| метки: испытано, рассчитано, заявлено | `Label::Measured`, `Estimate`, `Vision` | How far a number can be trusted (the InfoSpace labels) |
| проект и версия | `Kind::design` | Design and version of a kind |
| разрешение | `State`: `Leaf`, `Collapsed`, `Expanded` | How much of a node is in memory |
| вещи, места, люди и власть | `Axis::Things`, `Places`, `People` | The three axes of the cascade |
| уровни каскада | `Level` | Material to Platform; Room to Space; Person to Civilization |
| граница мира | `World::border` | Net stock that came in or went out of the world |
| волна наверх | ratings that follow the children | A part change shows up in every parent's passport |
| право записи | (track 1) | Which server may change an entity |
| поселение | `Level::Settlement`, `demo::settlement_world` | Farms, a city core and ice haulers under one passport |
| спрос и предложение | `water_demand_l_day`, `water_supply_l_day` | Water that the settlement loses each day, and water that the haulers bring |
| цена воды | `water_price` | `4 000 × demand / supply`, in credits per 10 000 L |
| формула | `RatingSource::Lost`, `RatingSource::Ratio` | A parent rating computed from ratings listed before it (ADR 0007) |
| такт, время мира | `economy::Economy::step`, `TICKS_PER_DAY` | One tick is one game hour (ADR 0008) |
| маршрут, рейс, цистерна в пути | `Params::travel_ticks`, `Shipment` | A load on the road is part of the haulers' stock until it reaches the depot |
| стоимость перевозки | `Params::freight_cost` | What one delivery costs the haulers, in credits per 10 000 L («заявлено») |
| инерция рынка | `adjust_ticks`, `order_hour` | Orders go out once a day, and the price closes only part of the gap each hour |
| равновесная цена | `Economy::clearing` | The price that would clear the last orders and the last day of deliveries |
| высшие акторы, намерение | `HaulerGoal`, `OfficeGoal`, `haulers_intent`, `office_intent` | The ice haulers and the city water office change their goals when the price crosses their thresholds |
| верстак | `cascade_web::Live`, `Bench` | Parts the player took out; only putting a part back changes the world |
| серый 3D, грейбокс | greybox, `apps/greybox` | The game in 3D without art, on the real core, in the browser (ADR 0009, ADR 0010) |
| метрики игрока | `R`, `H`, `EYE`, `STEP`, `JUMP`, `WALK`, `RUN` in `apps/greybox/index.html` | Size and moves of a person, in metres and seconds: the numbers that fix the scale of every room |
| задник | backdrop: the city, the lift, the station | Far scenery in real scale; its numbers are labelled «заявлено» |
| раскрыть на месте | `openNode` in the greybox | A thing opens into its parts from the core where it stands, and closes back |
| метрический полигон | metrics gym | A grey room that fixes human scale: doors, stairs, walk and jump |
| стенд тестов | test bench | Separate and joint runs of the modules, with headless bots under load (ADR 0009) |
| единая карта цены | cost map (ADR 0011, not built) | Outer costs (fuel, time, risk) and inner costs (steps, tools, knowledge) of reaching a state of the world, in one unit; an internal balance tool |
| тело, глаза, действие, интерфейс | rules BODY-1 to BODY-3 | The player reaches the world only through the character's body ([rules/body.md](rules/body.md)) |
| один мир, без загрузок, без паузы, без телепорта | rules WORLD-1 to WORLD-4 | The world is one and does not stop ([rules/world.md](rules/world.md)) |
| глубина слоями, пломба | rules DEPTH-1 to DEPTH-3 (draft) | Depth open to all, unfolding in layers ([rules/depth.md](rules/depth.md)) |
| исключение | `EX-1` to `EX-4` | The only allowed breaks of a rule ([rules/README.md](rules/README.md)) |

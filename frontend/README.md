# `create-preact`

<h2 align="center">
  <img height="256" width="256" src="./src/assets/preact.svg">
</h2>

<h3 align="center">Get started using Preact and Vite!</h3>

## Getting Started

-   `npm run dev` - Starts a dev server at http://localhost:5173/

-   `npm run build` - Builds for production, emitting to `dist/`

-   `npm run preview` - Starts a server at http://localhost:4173/ to test production build locally


            <header className="hero-header">
              <section>
                <span className="airline-badge">
                  {/*{activeFlight.value?.airlineCode}*/}
                </span>
                <hgroup>
                  {/*<h1>{activeFlight.value?.airlineName}</h1>*/}
                  <p className="subtitle">
                    <span>
                      {/*Callsign: <strong>{activeFlight.value?.callsign}</strong>*/}
                    </span>
                    <span className="divider">|</span>
                    <span>
                      Flight:{" "}
                      {/*<strong>{activeFlight.value?.flightNumber}</strong>*/}
                    </span>
                  </p>
                  <p className="aircraft-type">
                    {/*{activeFlight.value?.aircraftType}*/}
                  </p>
                </hgroup>
              </section>

              <button
                type="button"
                className="settings-btn"
                onClick={onOpenSettings}
              >
                ⚙ Settings
              </button>
            </header>



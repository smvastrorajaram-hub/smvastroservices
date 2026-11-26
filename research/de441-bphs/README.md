# DE441 BPHS Shadbala — production architecture

The Horoscope production Shadbala route now selects one calculation pipeline with two astronomical providers:

1. **Primary online provider — JPL DE441 via Horizons.** The provider retrieves simultaneous geometric barycentric state vectors for Sun, Earth, Moon, Mercury, Venus, and the Mars/Jupiter/Saturn system centres. The target-minus-Earth vector supplies geocentric true longitude. No light-time or aberration correction is applied.
2. **Offline provider — local Swiss .se1.** When the browser is offline or the DE441 provider cannot be reached, server-wrapper.browser.mjs transparently selects the local Swiss engine. The page continues to calculate; it does not show a DE441-unavailable error. The result metadata records the selected provider accurately.
3. **One BPHS calculation assembly.** Both providers use the same six Bala components, same post-assembly Graha Yuddha adjustment, Total Virupa, Total Rupa, Required Rupa, Ratio, and Rank calculation rules. The offline provider uses the same-planet/Earth mean-anomaly-vector construction for Mean Longitude and the same planet's own osculating aphelion direction for the Śīghroccheya input.
4. **Same-planet five-graha input contract.** For Mercury, Venus, Mars, Jupiter, and Saturn: (a) derive the planet and Earth's heliocentric osculating elements; (b) form circularized mean-anomaly vectors in each orbital plane; (c) subtract Earth's mean vector from the planet mean vector to obtain geocentric Mean Longitude; (d) use that same planet's own heliocentric osculating aphelion direction as the Śīghroccheya numerical input; (e) use geometric geocentric True Longitude from the selected ephemeris; (f) apply BPHS I Chapter 27 verses 24–25 arithmetic.
5. **Sun and Moon:** Sun Cheshta reuses Ayana Bala and Moon Cheshta reuses Paksha Bala under BPHS I Chapter 27 verse 18. Sun/Moon are not assigned invented Mean or Śīghroccheya values.

## Supported time and frame

- Requested Gregorian civil years: **600–2999**.
- Reference frame: Lahiri Nirayana.
- Frame selection: IAU-1976 mean ecliptic-of-date for civil years 1799–2202 inclusive; Owen 1990 long-term mean ecliptic-of-date outside that interval.
- The 600–2999 range and the IAU-1976 1799–2202 interval are retained.
- DE441 online state vectors use the same selected output frame for position and velocity. The offline Swiss provider retains the local .se1 assets and uses the matching same-planet input construction.

## Production output

Seven grahas are assembled in the same pipeline: Sthana, Dig, Kala, Cheshta, Naisargika, and Drig Bala; then pre-war totals; then the BPHS Graha Yuddha adjustment outside the six component balances; then Total Virupa, Total Rupa, Required Rupa, Ratio, and Rank.

Classical numerical certification is not a prerequisite for using the selected modern DE441-derived numerical inputs. Metadata continues to distinguish the selected astronomical provider and does not claim a classical certification.

## Browser and offline behaviour

server-wrapper.browser.mjs selects DE441 first while online and local Swiss .se1 if offline or if the DE441 state-vector request fails. The local Swiss fallback remains cached by the Horoscope service worker. The standalone DE441 Cheshta preview page has been removed; the DE441 modules are imported by the active production Shadbala engine.

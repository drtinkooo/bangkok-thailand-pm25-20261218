# Thailand PM2.5 map — 18 December 2026

Historical snapshot at 08:00 ICT, transcribed from the supplied GISTDA Check Foon report and screenshots. This is not live air-quality data. The screenshots supply values for the top 13 provinces and all 50 Bangkok districts; other provinces have no mapped value. The report states that 36 provinces were orange, while the province screenshot shows Chon Buri in red. Bangkok district values are hourly; the provincial averaging period is unspecified.

[Open the dashboard](https://drtinkooo.github.io/bangkok-thailand-pm25-20261218/).

Boundaries: [OpenGISData-Thailand](https://github.com/chingchai/OpenGISData-Thailand), CC BY 4.0. Basemap: © OpenStreetMap contributors. Leaflet is distributed under the BSD 2-Clause license.

Open `index.html` directly or use a static web server; online access is needed for basemap tiles. To regenerate the data, download `provinces.geojson` and `districts.geojson` from OpenGISData-Thailand into `data/` as `provinces_raw.geojson` and `districts_raw.geojson`, then run `node build.js`.

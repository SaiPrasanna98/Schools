FROM node:22-alpine AS catalog
WORKDIR /src
COPY package.json ./
COPY js ./js
RUN node --input-type=module -e "import { schools, exclusions } from './js/schools.js'; import { writeFileSync } from 'node:fs'; writeFileSync('/catalog.json', JSON.stringify({ schools, exclusions }));"

FROM python:3.12-slim
WORKDIR /app
COPY services/api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY services/api/app ./app
COPY services/api/alembic ./alembic
COPY services/api/alembic.ini .
COPY --from=catalog /catalog.json /app/catalog.json
ENV CATALOG_JSON=/app/catalog.json
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

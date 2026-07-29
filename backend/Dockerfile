ARG BASE_IMAGE=python:3.12-slim
FROM ${BASE_IMAGE}

WORKDIR /app

COPY pyproject.toml .
COPY backend/ backend/
RUN pip install --no-cache-dir .
RUN cp -r backend/* .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

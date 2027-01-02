---
title: "Building an e-commerce Data Lakehouse: A Step-by-Step Tutorial"
description: "A Step-by-Step Tutorial to create a data lakehouse"
pubDate: 2026-08-16
tags: ["data engineering", "lakehouse"]
---


# Building an Ecommerce Data Lakehouse: A Step-by-Step Tutorial

Ever wonder how companies like Amazon or Google process millions of events in real-time? In this tutorial, you'll build a production-grade data pipeline using modern open-source tools that can handle exactly that workload.

## What You'll Build

A complete data lakehouse pipeline that:
- Ingests transactional data from PostgreSQL
- Processes behavioral clickstream data
- Transforms data through the Medallion Architecture (Bronze → Silver → Gold)
- Stores results in Apache Iceberg tables on MinIO
- Orchestrates everything with Apache Airflow

---

## Prerequisites

Before starting, ensure you have:
- Docker and Docker Compose installed
- Basic Python knowledge
- ~2GB RAM for the development environment

---

## Step 1: Infrastructure Setup with Docker
First, let’s set up our entire infrastructure.
![alt text](image.png)
This can be setup using Docker, refer this [github repo](https://github.com/av1nash/ecommerce_data_pipeline) file: docker-compose.yml

To start the stack:
```
docker-compose up -d
```
Wait a few minutes, then access Airflow at

http://localhost:8080

(username/password: airflow/airflow).

---

## Step 2: Data Simulation
Create a script to generate mock ecommerce data. Refer file [generate_data.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/scripts/generate_data.py) in the github repo for a sample script.

Run it:
```
python scripts/generate_data.py
```

---

## Step 3: Airflow DAGs for Ingestion

Create [dags/ingestion_dag.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/dags/ingestion_dag.py):

![alt text](image-1.png)

---

## Step 4: Processing Pipeline - Medallion Architecture

Now for the core transformation. Create PySpark scripts in [spark_jobs/](https://github.com/av1nash/ecommerce_data_pipeline/tree/main/spark_jobs).

### Bronze Layer: Raw Data Ingestion
[spark_jobs/raw_to_bronze.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/spark_jobs/raw_to_bronze.py)

Ingests CSV/JSON from S3 (MinIO) into Iceberg bronze tables in Glue Catalog. 5 source tables → bronze layer with _ingested_at and _source_file metadata columns.

![alt text](image-2.png)

### Silver Layer: Clean & Enrich

[spark_jobs/silver_layer.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/spark_jobs/bronze_to_silver.py):
Cleans/transforms bronze data to silver. 5 source tables → 5 silver tables with data cleaning: email lower/trim, timestamp standardization, category lowering, date parsing, and filtering.
![alt text](image-3.png)

### Gold Layer: Business Metrics

[spark_jobs/gold_layer.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/spark_jobs/silver_to_gold.py):

Aggregates silver to gold fact table. Reads 3 silver tables, joins items+orders+products, groups by date+category, aggregates total_revenue and order_count.

![alt text](image-4.png)


---

## Step 5: Airflow DAG for Processing

Create [dags/processing_dag.py](https://github.com/av1nash/ecommerce_data_pipeline/blob/main/dags/processing_dag.py):

This DAG orchestrates a daily ETL process that transforms raw ecommerce event data into a gold-level fact table suitable for business intelligence and analytics.

![alt text](image-5.png)
---

## Step 6: Querying the Data
Now you can query your data using Spark SQL or connect a BI tool.

Exec into your spark-master container and launch a SQL shell with the same Iceberg catalog config your job uses:

```
docker compose exec spark-master spark-sql \
  --conf spark.sql.catalog.glue_catalog=org.apache.iceberg.spark.SparkCatalog \
  --conf spark.sql.catalog.glue_catalog.type=hadoop \
  --conf spark.sql.catalog.glue_catalog.warehouse=s3a://your-bucket/warehouse \
  --conf spark.sql.extensions=org.apache.iceberg.spark.extensions.IcebergSparkSessionExtensions
```

Then query directly:
```
SELECT * FROM glue_catalog.bronze.customers LIMIT 10;

SELECT * FROM glue_catalog.gold.fact_daily_sales LIMIT 10;
```

---

## Summary & Next Steps

You've now built a complete data lakehouse pipeline:

1.  **Infrastructure**: Docker Compose with Airflow, Spark, MinIO, PostgreSQL
2.  **Data Ingestion**: PostgreSQL → MinIO raw zone
3.  **Medallion Architecture**: Bronze → Silver → Gold with Iceberg
4.  **Business Metrics**: Ready for analytics and ML
5.  **Orchestration**: Airflow DAGs for end-to-end automation

### Where to Go From Here:

- Integrate Great Expectations for formal data quality checks
- Add a Trino/Presto query engine for SQL access
- Build dashboards with Superset or Metabase
- Implement CDC (Change Data Capture) for real-time updates
- Add monitoring with Prometheus + Grafana

The full code is available in the [ecommerce_data_pipeline](https://github.com/av1nash/ecommerce_data_pipeline) directory. Happy data hunting!

---

*This tutorial was inspired by the Medallion Architecture pattern and modern data lakehouse principles. All components are production-grade ready with Apache Airflow, Apache Spark, and Apache Iceberg.*
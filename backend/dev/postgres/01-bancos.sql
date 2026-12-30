\set ON_ERROR_STOP on
\getenv api_password API_DB_PASSWORD
\getenv keycloak_password KEYCLOAK_DB_PASSWORD
CREATE ROLE treinopp_api LOGIN PASSWORD :'api_password';
CREATE DATABASE treinopp OWNER treinopp_api;
CREATE ROLE treinopp_keycloak LOGIN PASSWORD :'keycloak_password';
CREATE DATABASE treinopp_keycloak OWNER treinopp_keycloak;

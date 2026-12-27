# Node.js

## node-dependency-types

Node.js does not strip types from TypeScript files under `node_modules`, so a package manager that installs there cannot run the CLI from source.

- Context: 2026-12-25; Node.js 24.22.3 on Linux
- Evidence: Running an `.mts` file under `node_modules` fails with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`

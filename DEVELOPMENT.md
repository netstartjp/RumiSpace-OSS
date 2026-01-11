# Development Notes

## License Generation

When adding new dependencies, please run the following command to update the license list:

```bash
npm run generate-licenses
```

This updates `frontend/public/licenses.json`.

**Note:** The `licenses.json` file has been cleared to remove personal path information. You **must** run this command before building or releasing to ensure license attribution is present.

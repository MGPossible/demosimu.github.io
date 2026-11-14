The published application bundles the experimental PDB coordinates in this folder.

The file `1LYZ.pdb` is obtained from the RCSB Protein Data Bank at build time by:

```sh
npm run prepare:structure
```

Source: https://www.rcsb.org/structure/1LYZ
Download endpoint: https://files.rcsb.org/download/1LYZ.pdb

The application does not contact RCSB at runtime. The GitHub Actions workflow creates and validates this local asset before the Vite build.

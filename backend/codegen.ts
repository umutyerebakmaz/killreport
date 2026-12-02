import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'src/schemas/**/*.graphql',
  generates: {
    'src/generated-schema.graphql': {
      plugins: ['schema-ast'],
    },
    'src/generated-types.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        // `import type`, so a mapper never loads its module (and with it
        // Prisma and Redis) at run time
        useTypeImports: true,
        // What a resolver returns for a type, when it is not the GraphQL type
        // itself: fields such as killLossTotals are resolved from it later
        mappers: {
          CharacterCorporationHistory:
            '@services/character/character-corporation-history.service#CorporationHistoryRow',
        },
      },
    },
  },
  hooks: {},
};

export default config;

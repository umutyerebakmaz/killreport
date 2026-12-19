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
          IntelReport:
            '@services/intel/intel-share.service#StoredIntelReport as StoredIntelReportModel',
          IntelResult: '@services/intel/types#IntelResult as IntelResultModel',
          IntelDscan:
            '@services/intel/types#IntelDscanResult as IntelDscanResultModel',
          IntelShip: '@services/intel/types#IntelShip as IntelShipModel',
          IntelShipGroup:
            '@services/intel/types#IntelShipGroup as IntelShipGroupModel',
          IntelTypeCount:
            '@services/intel/types#IntelTypeCount as IntelTypeCountModel',
          IntelLocal:
            '@services/intel/types#IntelLocalResult as IntelLocalResultModel',
          IntelLocalGroup:
            '@services/intel/types#IntelLocalGroup as IntelLocalGroupModel',
          IntelPilot:
            '@services/intel/types#IntelPilotResult as IntelPilotResultModel',
          IntelShipUse:
            '@services/intel/types#IntelShipUse as IntelShipUseModel',
          IntelFlagCount:
            '@services/intel/types#IntelFlagCount as IntelFlagCountModel',
          BattleReport:
            '@services/battle-report/battle-report.service#StoredBattleReport as StoredBattleReportModel',
          BattleReportRange:
            '@services/battle-report/types#BattleRangeWithStats as BattleRangeModel',
          BattleReportPreview:
            '@services/battle-report/battle-report-preview.service#BattlePreview as BattlePreviewModel',
          BattleReportPreviewRange:
            '@services/battle-report/battle-report-preview.service#BattlePreviewRow as BattlePreviewRowModel',
          BattleReportUnit:
            '@services/battle-report/types#BattleUnit as BattleUnitModel',
          BattleReportPilot:
            '@services/battle-report/types#BattlePilot as BattlePilotModel',
          BattleReportPilotShip:
            '@services/battle-report/types#BattlePilotShip as BattlePilotShipModel',
          BattleReportShip:
            '@services/battle-report/types#BattleShip as BattleShipModel',
          BattleReportLoss:
            '@services/battle-report/types#BattleLoss as BattleLossModel',
          BattleReportList:
            '@services/battle-report/battle-report-list.service#BattleReportListPage as BattleReportListPageModel',
          BattleReportListItem:
            '@services/battle-report/battle-report-list.service#BattleReportListItem as BattleReportListItemModel',
          BattleReportTeamUnit:
            '@services/battle-report/battle-report-list.service#TeamUnitRef as TeamUnitRefModel',
          BattleReportUnitShip:
            '@services/battle-report/battle-report-list.service#TeamUnitShip as TeamUnitShipModel',
        },
      },
    },
  },
  hooks: {},
};

export default config;

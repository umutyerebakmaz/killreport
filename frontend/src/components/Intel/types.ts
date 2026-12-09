import type { IntelResultFieldsFragment } from '@/generated/graphql';

export type IntelDscanData = NonNullable<IntelResultFieldsFragment['dscan']>;
export type IntelLocalData = NonNullable<IntelResultFieldsFragment['local']>;
export type IntelPilotData = IntelLocalData['pilots'][number];

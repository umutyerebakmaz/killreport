import type {
  BattleReportShareCardProps,
  BattleReportShareTeam,
} from '@/lib/shareCard/battleReportShare';
import { SHARE } from '@/lib/shareCard/palette';
import NameBlock from './NameBlock';
import ShareCardFrame from './ShareCardFrame';
import StatNumber from './StatNumber';

const ONE_LINE = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const;

/** One team: colour, letter, its biggest unit, logos, ISK destroyed. */
function TeamRow({ team }: { team: BattleReportShareTeam }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 92 }}>
      <div
        style={{
          width: 8,
          height: 76,
          marginRight: 18,
          background: team.color,
        }}
      />
      <div
        style={{
          width: 44,
          fontSize: 52,
          fontWeight: 700,
          lineHeight: 1,
          color: team.color,
        }}
      >
        {team.letter}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: 0,
          marginLeft: 12,
        }}
      >
        <div
          style={{
            fontSize: 28,
            fontWeight: 500,
            color: SHARE.text,
            ...ONE_LINE,
          }}
        >
          {team.leadName}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
          {team.logos.map((logo, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${logo}-${i}`}
              src={logo}
              width={30}
              height={30}
              alt=""
              style={{ marginRight: 5 }}
            />
          ))}
          {team.moreUnits > 0 ? (
            <div
              style={{
                fontSize: 20,
                color: SHARE.faint,
                marginLeft: 2,
                flexShrink: 0,
              }}
            >
              {`+${team.moreUnits}`}
            </div>
          ) : null}
          <div
            style={{
              fontSize: 20,
              color: SHARE.faint,
              marginLeft: 12,
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            {`${team.pilots} pilots`}
          </div>
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          marginLeft: 16,
        }}
      >
        <div
          style={{
            fontSize: 40,
            fontWeight: 700,
            lineHeight: 1,
            color: SHARE.isk,
          }}
        >
          {team.destroyed}
        </div>
        <div
          style={{
            marginTop: 6,
            fontSize: 18,
            letterSpacing: 2,
            color: SHARE.faint,
            whiteSpace: 'nowrap',
          }}
        >
          {`DESTROYED · ${team.efficiency}`}
        </div>
      </div>
    </div>
  );
}

/**
 * The battle report share card: where and when with the totals on the
 * left, the teams with their ISK destroyed and a balance bar on the right.
 */
export default function BattleReportShareCard({
  p,
}: {
  p: BattleReportShareCardProps;
}) {
  const pieces = [
    p.regionName && { text: p.regionName, color: SHARE.region },
    p.moreSystems && { text: p.moreSystems, color: SHARE.muted },
  ].filter((piece) => !!piece);
  const subtitle =
    pieces.length === 2
      ? [pieces[0], { text: ' · ', color: SHARE.muted }, pieces[1]]
      : pieces;

  return (
    <ShareCardFrame
      bar="red"
      left={
        <div
          style={{
            display: 'flex',
            flex: 1,
            position: 'relative',
            background: SHARE.ground,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 22,
              right: 22,
              top: 28,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ fontSize: 24, letterSpacing: 4, color: SHARE.faint }}>
              BATTLE REPORT
            </div>
            <div style={{ marginTop: 10, fontSize: 30, color: SHARE.date }}>
              {p.date}
            </div>
            {p.duration ? (
              <div style={{ marginTop: 4, fontSize: 26, color: SHARE.muted }}>
                {`${p.duration} of fighting`}
              </div>
            ) : null}
            <div style={{ display: 'flex', marginTop: 36 }}>
              <StatNumber
                value={p.kills}
                label="Kills"
                color={SHARE.red}
                size={64}
              />
              <div style={{ display: 'flex', marginLeft: 40 }}>
                <StatNumber
                  value={p.pilots}
                  label="Pilots"
                  color={SHARE.text}
                  size={64}
                />
              </div>
            </div>
            <div style={{ display: 'flex', marginTop: 24 }}>
              <StatNumber
                value={p.iskLost}
                label="ISK lost"
                color={SHARE.isk}
                size={64}
              />
            </div>
          </div>
          <NameBlock
            title={[
              { text: `${p.secText} `, color: p.secColor },
              { text: p.systemName },
            ]}
            subtitle={subtitle.length > 0 ? subtitle : undefined}
          />
        </div>
      }
      right={
        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'center',
            paddingLeft: 36,
            paddingRight: 40,
            background: SHARE.surface,
          }}
        >
          {p.teams.map((team) => (
            <TeamRow key={team.letter} team={team} />
          ))}
          <div
            style={{
              display: 'flex',
              height: 14,
              marginTop: 24,
              background: SHARE.inset,
            }}
          >
            {p.teams
              .filter((team) => team.share > 0)
              .map((team) => (
                <div
                  key={team.letter}
                  style={{
                    width: `${team.share * 100}%`,
                    height: 14,
                    background: team.color,
                  }}
                />
              ))}
          </div>
        </div>
      }
      footerRight={
        <div style={{ fontSize: 26, color: SHARE.muted }}>Battle Report</div>
      }
    />
  );
}

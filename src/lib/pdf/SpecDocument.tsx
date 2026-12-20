import { Document, Page } from '@react-pdf/renderer';
import { pageStyles } from './styles';
import {
  Section,
  Subheading,
  Body,
  BulletList,
  Card,
  DocHeader,
  PageFooter,
  Table,
  TableRow,
  TableCell,
} from './primitives';
import type { Spec, Competitor } from '../schemas/spec';
import { Text } from '@react-pdf/renderer';
import { pdfFont, pdfSpacing, pdfColors } from '@/src/brand/pdfTokens';
import { agency } from '@/src/brand/agency';
import { blockStyles } from './styles';
import { hoursFor, weeksFor, HOURS_PER_WEEK } from '../estimate';
import { View } from '@react-pdf/renderer';
import type { ProjectSize, Range, Speed } from '../estimate';

type Gaps = { opportunities: string[]; specRefinements: string[] };
type T = (key: string, values?: Record<string, string | number>) => string;

const CONTACT_EMAIL = 'example@mail.com'; // Replace with your actual contact email

export type SpecPdfProps = {
  spec: Spec;
  competitors: Competitor[];
  gaps: Gaps;
  t: T;
  logoSrc?: string;
  contact?: { name: string; company: string; email: string };
};

function Briefing({ spec, t }: { spec: Spec; t: T }) {
  return (
    <Section title={t('briefing.title')}>
      <Subheading>{t('briefing.problem')}</Subheading>
      <Body>{spec.problem}</Body>
      <Subheading>{t('briefing.users')}</Subheading>
      <Body>{spec.targetUsers}</Body>
    </Section>
  );
}

const COMP_COLS = { name: 2, summary: 3, strengths: 2.5, weaknesses: 2.5 };

function Competitors({ competitors, t }: { competitors: Competitor[]; t: T }) {
  return (
    <Section title={t('competitors.title')}>
      <Table>
        <TableRow header>
          <TableCell header flex={COMP_COLS.name}>
            {t('competitors.name')}
          </TableCell>
          <TableCell header flex={COMP_COLS.summary}>
            {t('competitors.summary')}
          </TableCell>
          <TableCell header flex={COMP_COLS.strengths}>
            {t('competitors.strengths')}
          </TableCell>
          <TableCell header flex={COMP_COLS.weaknesses}>
            {t('competitors.weaknesses')}
          </TableCell>
        </TableRow>
        {competitors.map((c) => (
          <TableRow key={c.name}>
            <TableCell flex={COMP_COLS.name}>
              <Text style={{ fontFamily: pdfFont.bold }}>{c.name}</Text>
              <Text style={blockStyles.cardMeta}>{c.url}</Text>
            </TableCell>
            <TableCell flex={COMP_COLS.summary}>{c.oneLiner}</TableCell>
            <TableCell flex={COMP_COLS.strengths}>
              <BulletList items={c.strengths} />
            </TableCell>
            <TableCell flex={COMP_COLS.weaknesses}>
              <BulletList items={c.weaknesses} />
            </TableCell>
          </TableRow>
        ))}
      </Table>
    </Section>
  );
}

function Gap({ gaps, t }: { gaps: Gaps; t: T }) {
  return (
    <Section title={t('gap.title')}>
      <Table>
        <TableRow header>
          <TableCell header flex={1}>
            {t('gap.opportunities')}
          </TableCell>
          <TableCell header flex={1}>
            {t('gap.refinements')}
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell flex={1}>
            <BulletList items={gaps.opportunities} />
          </TableCell>
          <TableCell flex={1}>
            <BulletList items={gaps.specRefinements} />
          </TableCell>
        </TableRow>
      </Table>
    </Section>
  );
}

const TIERS = ['small', 'medium', 'large', 'open'] as const;
const TIME_COLS = { size: 1.25, hours: 1.35, parttime: 1.4, fulltime: 2 };

function formatRange({ min, max }: Range) {
  return min === max ? `${min}` : `${min}–${max}`;
}

function hoursText(size: ProjectSize, t: T) {
  const hours = hoursFor(size);
  if (size === 'open') return t('time.hoursFrom', { hours: hours.min });
  return t('time.hours', { range: formatRange(hours) });
}

function weeksText(size: ProjectSize, speed: Speed, t: T) {
  const weeks = weeksFor(size, speed);
  if (weeks === null) return t('time.letsTalk');
  return t('time.weeks', { range: formatRange(weeks), count: weeks.max });
}

function SpecHighlights({ spec, t }: { spec: Spec; t: T }) {
  return (
    <Section title={t('spec.title')}>
      <Subheading>{t('spec.features')}</Subheading>
      <BulletList items={spec.mvpFeatures} />
      <View style={{ marginTop: pdfSpacing.paragraph }} />
      <Subheading>{t('spec.estimate')}</Subheading>
      <Table style={{ alignSelf: 'flex-start', width: '100%' }}>
        <TableRow header>
          <TableCell header flex={TIME_COLS.size}>
            {t('time.tierHeader')}
          </TableCell>
          <TableCell header flex={TIME_COLS.hours}>
            {t('time.hoursHeader')}
          </TableCell>
          <TableCell header flex={TIME_COLS.parttime}>
            {t('time.parttime', { hours: HOURS_PER_WEEK.parttime })}
          </TableCell>
          <TableCell header flex={TIME_COLS.fulltime}>
            {t('time.fulltime', { hours: HOURS_PER_WEEK.fulltime })}
          </TableCell>
        </TableRow>
        {TIERS.map((tier) => {
          const selected = tier === spec.complexityTier;
          return (
            <TableRow key={tier} highlight={selected}>
              <TableCell flex={TIME_COLS.size}>
                <Text
                  style={selected ? { fontFamily: pdfFont.bold } : undefined}
                >
                  {t(`spec.tier.${tier}`)}
                </Text>
                {selected && (
                  <Text style={blockStyles.cardMeta}>
                    {t('time.yourEstimate')}
                  </Text>
                )}
              </TableCell>
              <TableCell flex={TIME_COLS.hours}>{hoursText(tier, t)}</TableCell>
              <TableCell flex={TIME_COLS.parttime}>
                {weeksText(tier, 'parttime', t)}
              </TableCell>
              <TableCell flex={TIME_COLS.fulltime}>
                {weeksText(tier, 'fulltime', t)}
              </TableCell>
            </TableRow>
          );
        })}
      </Table>
      <Body>{t('time.openNote', { label: t('spec.tier.open') })}</Body>
      <Body>{t('time.note')}</Body>
    </Section>
  );
}

function NextStep({ t }: { t: T }) {
  return (
    <Section title={t('nextStep.title')}>
      <Body>{t('nextStep.body')}</Body>
      <Text style={{ fontFamily: pdfFont.bold, color: pdfColors.primary }}>
        {t('nextStep.contact', { email: CONTACT_EMAIL })}
      </Text>
    </Section>
  );
}

export function SpecDocument({
  spec,
  competitors,
  gaps,
  t,
  logoSrc,
  contact,
}: SpecPdfProps) {
  return (
    <Document title={spec.title} author={agency.name}>
      <Page size="A4" style={pageStyles.page}>
        <DocHeader title={spec.title} logoSrc={logoSrc} />
        <Briefing spec={spec} t={t} />
        <Competitors competitors={competitors} t={t} />
        <Gap gaps={gaps} t={t} />
        <SpecHighlights spec={spec} t={t} />
        <NextStep t={t} />
        <PageFooter />
      </Page>
    </Document>
  );
}

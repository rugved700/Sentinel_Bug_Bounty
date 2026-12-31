import { AmbientBlobs } from '../../components/ambient-blobs';
import {
  FinalActionSection,
  LandingFaqSection,
  PrivateStaysPrivateSection,
  ResearcherNeedsSection,
  TeamRolesSection,
} from '../../components/marketing/landing-sections-bottom';
import {
  FlawTypesSection,
  FourMomentsSection,
  GoodReportAndStatusesSection,
  HeroSection,
  ProgramTypesSection,
  SampleProgramsSection,
} from '../../components/marketing/landing-sections-top';
import { WorkspacePreviewSection } from '../../components/marketing/workspace-preview-section';

export default function PublicHomePage() {
  return (
    <>
      <AmbientBlobs variant="public" />
      <div className="relative space-y-[72px] pb-8 md:space-y-[112px]">
        <HeroSection />
        <ProgramTypesSection />
        <FlawTypesSection />
        <FourMomentsSection />
        <GoodReportAndStatusesSection />
        <SampleProgramsSection />
        <ResearcherNeedsSection />
        <WorkspacePreviewSection />
        <PrivateStaysPrivateSection />
        <TeamRolesSection />
        <LandingFaqSection />
        <FinalActionSection />
      </div>
    </>
  );
}

export const dynamic = 'force-dynamic';

import OfflineBanner from "@/components/OfflineBanner";
import { getLoggedInUser } from "@/lib/actions/user.actions";
import { getUnreadWebsiteMessagesCount } from "@/lib/actions/website.actions";
import { getOnboardingPreferences, getAllTourProgress, getGettingStartedProgress } from "@/lib/actions/onboarding.actions";
import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const loggedIn = await getLoggedInUser();

  if (!loggedIn) redirect('/sign-in');
  if (loggedIn.userStatus !== 'active') redirect('/pending-approval');

  const [unreadMessagesCount, preferences, tourProgress, checklistProgress] = await Promise.all([
    getUnreadWebsiteMessagesCount().catch(() => 0),
    getOnboardingPreferences(),
    getAllTourProgress(),
    getGettingStartedProgress(),
  ]);

  return (
    <OnboardingProvider
      initialPreferences={preferences}
      initialTourProgress={tourProgress}
      initialChecklistProgress={checklistProgress}
    >
      <div className="flex h-screen w-full bg-background text-foreground antialiased selection:bg-accent/20 selection:text-accent overflow-hidden">
        <Sidebar user={loggedIn} initialUnreadMessages={unreadMessagesCount} />
        
        {/* Main Column */}
        <div className="flex size-full flex-col overflow-hidden relative">
          <OfflineBanner />
          
          {/* Main App Canvas — scrollable */}
          <main id="main-scroll-canvas" data-scroll-container="true" className="flex-1 overflow-y-auto relative z-10 bg-background">
            {/* Subtle mesh background for premium feel */}
            <div className="absolute top-0 left-0 w-full h-[500px] bg-mesh-gradient pointer-events-none opacity-30 z-0"></div>

            <div className="relative z-10 min-h-full p-4 lg:p-8">
              {children}
            </div>
          </main>
        </div>
      </div>
    </OnboardingProvider>
  );
}
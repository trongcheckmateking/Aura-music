"use client";

import { useAura } from "./home/use-aura";
import { MusicSources } from "./home/music-sources";
import { Navigation } from "./home/navigation";
import { AccountPage } from "./home/account";
import { Discover } from "./home/discover";
import { ArtistPage } from "./home/artist";
import { TrackPage } from "./home/track";
import { Results } from "./home/results";
import { Player } from "./home/player";
import { Panels } from "./home/panels";

export default function Home() {
  const view = useAura();
  return (
    <>
      <Navigation view={view} />
      <main key={view.section} className="shell sectionMotion">
        <AccountPage view={view} />
        <MusicSources view={view} />
        {!view.navigation.sources.online&&<Discover view={view} />}
        <ArtistPage view={view} />
        <TrackPage view={view} />
        {!view.navigation.sources.online&&<Results view={view} />}
      </main>
      <Player view={view} />
      <Panels view={view} />
    </>
  );
}

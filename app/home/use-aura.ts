"use client";

import {useNavigation} from "./use-navigation";
import {usePlayer} from "./use-player";
import {useAccount} from "./use-account";
import {useCatalog} from "./use-catalog";
import {useTracks} from "./use-tracks";
import {useProgress} from "./sync";
import {usePwa} from "../pwa";

export function useAura(){
  const navigation = useNavigation();
  const pwa = usePwa();
  const player = usePlayer(navigation.say);
  const account = useAccount(navigation);
  useProgress(player,account.me?.handle);
  const catalog = useCatalog(navigation,account,player);
  const tracks = useTracks(navigation,account,player);
  const {route,liked,personal}=navigation;
  const {me}=account;
  const section = liked ? "library" : personal || (me && route==="@"+me.handle) ? "personal" : "home";
  return {navigation,player,account,catalog,tracks,pwa,section} as const;
}
export type HomeView=ReturnType<typeof useAura>;
export type HomeProps={view:HomeView};

import { createContext, useContext } from 'react';
import { ArtworkRepository } from '../../engine/storage/repository';
import { IndexedDbDriver } from '../../engine/storage/indexeddb';
import { pureImageCodec, type ImageCodec } from '../../engine/format/doodle';
import { PwaController } from './pwa';
import { browserImageCodec } from '../editor/browser-codec';

export interface Services {
  repo: ArtworkRepository;
  pwa: PwaController;
  codec: ImageCodec;
}

export function createDefaultServices(): Services {
  const pwa = new PwaController();
  const useBrowserCodec =
    typeof document !== 'undefined' && (typeof OffscreenCanvas !== 'undefined' || typeof HTMLCanvasElement !== 'undefined');
  const codec = useBrowserCodec ? browserImageCodec : pureImageCodec;
  const driver = new IndexedDbDriver();
  const repo = new ArtworkRepository(driver, codec);
  return { repo, pwa, codec };
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesProvider is missing');
  return services;
}

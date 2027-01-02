import { Slot } from 'expo-router';
import ConsentBanner from '../src/components/ConsentBanner';

export default function RootLayout() {
  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100dvh'}}>
      <div style={{display: 'flex', flexDirection: 'column', flex: 1, overflow: 'auto'}}>
        <Slot />
      </div>
      <ConsentBanner />
    </div>
  );
}

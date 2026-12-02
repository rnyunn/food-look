
import DomeGallery from './component/DomeGallery';

export default function App() {
  return (
    <div
      style={{
        width: '100%',
        height: '100dvh',
        minHeight: '100svh',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <DomeGallery />
    </div>
  );
}

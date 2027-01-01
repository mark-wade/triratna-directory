import { APIProvider } from "@vis.gl/react-google-maps";
import { Component, ReactNode } from "react";
import {
  getMapsRefusal,
  useMapsRefusal,
  watchForMapsRefusal,
} from "../../utilities/mapsRefusal";

watchForMapsRefusal();

// Everything that uses Google Maps goes inside one of these, which shows the fallback instead if
// Google refuses to show a map (see mapsRefusal.ts)
export default function MapsProvider({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  const refusal = useMapsRefusal();

  return (
    <RefusalBoundary fallback={fallback}>
      {refusal ? (
        fallback
      ) : (
        <APIProvider apiKey={process.env.GOOGLE_MAPS_API_KEY ?? ""}>
          {children}
        </APIProvider>
      )}
    </RefusalBoundary>
  );
}

// Once Google has refused, even removing the markers from the map throws an error, which would
// otherwise replace the whole page with an error screen. Any other error is passed on.
class RefusalBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failure?: { error: unknown } }
> {
  state: { failure?: { error: unknown } } = {};

  static getDerivedStateFromError(error: unknown) {
    return { failure: { error } };
  }

  render() {
    if (!this.state.failure) {
      return this.props.children;
    }
    if (getMapsRefusal()) {
      return this.props.fallback;
    }
    throw this.state.failure.error;
  }
}

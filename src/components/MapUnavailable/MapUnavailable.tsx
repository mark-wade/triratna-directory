import { useMapsRefusal } from "../../utilities/mapsRefusal";
import Button from "../Button/Button";

export default function MapUnavailable() {
  // Nothing while reloading, as the message would only flash up
  if (useMapsRefusal() !== "unavailable") {
    return null;
  }

  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center px-6 py-10 text-center"
    >
      <h2 className="text-base font-semibold text-gray-900">Map unavailable</h2>
      <p className="mt-1 text-sm text-gray-500">
        Sorry, we can’t show the map at the moment. Please try again later.
      </p>
      <Button
        buttonStyle="secondary"
        className="mt-4 px-3 py-2"
        onClick={() => window.location.reload()}
      >
        Try again
      </Button>
    </div>
  );
}

/** Route params for the native stack. Kept in its own module so screens can import it freely. */
export type RootStackParamList = {
  Trips: undefined;
  TripDetail: { tripId: string; title: string };
  /** Presented modally. Not a gate: the app is fully usable without ever opening it. */
  Auth: undefined;
};

# MAPS IMPLEMENTATION RULES

## REPOSITORY IDENTITY

- Frontend/my-app = Captain App
- Frontend/App = User App
- Backend/WinkgetExpress = the single shared backend for Captain App and User App.

## ARCHITECTURAL RULES

1. Existing repository architecture is the source of truth.

2. Audit a subsystem before modifying it.

3. Never create a second ride lifecycle.

4. Never create parallel trip state.

5. Never create duplicate socket infrastructure.

6. Never create duplicate GPS/location watchers.

7. Never create multiple active navigation sessions.

8. Existing authoritative ride state must remain authoritative.

9. Before changing a socket event, trace:
   - every emitter
   - every listener
   - namespace
   - room
   - payload
   - authentication context

10. Pay special attention to socket contract drift such as:
    `ride-cancelled`
    versus
    `trip:cancelled`

11. Do not assume an event name is correct. Establish the canonical contract from repository evidence.

12. Preferred maps architecture:

    - Map rendering:
      Mapbox
    - User location search:
      Google Places API
    - Place details:
      Google Places API
    - Geocoding/reverse geocoding:
      Google Maps Platform APIs where Google location consistency is required
    - Road routing:
      Mapbox routing APIs
    - Captain turn-by-turn navigation:
      Mapbox Navigation SDK
    - Device location:
      Expo/native location infrastructure
    - Realtime:
      Existing Socket.IO/WebSocket infrastructure
    - Nearby captain discovery:
      Redis GEO where compatible with existing backend
    - Persistent spatial data:
      PostgreSQL/PostGIS only where justified

13. Do not force provider replacement if an existing production-grade equivalent is already implemented.

14. Expo Go is used for ordinary compatible testing.

15. APK/development builds are used for native functionality testing.

16. Never claim unsupported native functionality works in Expo Go.

17. Never fake native turn-by-turn navigation using JavaScript.

18. If Expo Prebuild or config plugins are required, use the correct production architecture.

19. Avoid manually patching generated native files when configuration belongs in an Expo config plugin.

20. Actual trip distance and ETA must come from a road routing provider.

21. Haversine may only be used for:
    - proximity checks
    - rough spatial filtering
    - arrival threshold support
    - GPS anomaly detection

22. Validate latitude and longitude.

23. Captain location tracking must be adaptive:

    - OFFLINE:
      No unnecessary high-frequency tracking.
    - AVAILABLE:
      Moderate tracking.
    - ACTIVE RIDE:
      Navigation-grade tracking.
    - BACKGROUND ACTIVE RIDE:
      Platform-permitted active tracking.

24. Never trust `captainId`, `userId`, or `tripId` purely from client socket payloads.

25. Use authenticated backend context and authoritative ride state.

26. Captain location must never be globally broadcast.

27. Location updates must be scoped to authorized ride participants.

28. Never expose server secrets through `EXPO_PUBLIC` variables.

29. Do not blindly use:
    - `--force`
    - `--legacy-peer-deps`
    - lockfile deletion
    - random dependency downgrades
    - cache clearing

30. When a build fails:
    - read the complete relevant error
    - identify the first meaningful root cause
    - trace the responsible code/configuration
    - fix the root cause
    - rerun the failed command

## PHASE EXECUTION RULE

A file named `MAPS_IMPLEMENTATION_STATE.md` will maintain cross-phase implementation state.

Every maps phase must:

1. Read `MAPS_IMPLEMENTATION_RULES.md` first.
2. Read `MAPS_IMPLEMENTATION_STATE.md` if it exists.
3. Verify documented assumptions against repository reality.
4. Preserve accepted architectural decisions unless repository evidence proves them wrong.
5. Implement only the requested phase scope.
6. Run relevant checks.
7. Update `MAPS_IMPLEMENTATION_STATE.md` before stopping.

`MAPS_IMPLEMENTATION_STATE.md` must track:

- Repository architecture discovered
- Existing maps architecture
- User location flow
- Captain location flow
- Ride lifecycle
- Socket contract matrix
- Architectural decisions
- Phase statuses
- Files changed by phase
- Dependencies added
- Environment variables required
- Known risks
- Blockers
- Next phase contract

Allowed phase statuses:

- PENDING
- IN_PROGRESS
- COMPLETE
- PARTIAL
- BLOCKED

Allowed feature verification statuses:

- IMPLEMENTED AND VERIFIED
- IMPLEMENTED — CREDENTIAL REQUIRED
- IMPLEMENTED — DEVICE VERIFICATION REQUIRED
- PARTIAL
- BLOCKED
- NOT IMPLEMENTED

Do not mark functionality VERIFIED only because TypeScript compiles.

Do not call native navigation verified without appropriate native/device verification.

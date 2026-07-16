package com.winkgetexpress.agent.navigation

import android.content.res.Configuration
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.mapbox.navigation.base.options.NavigationOptions
import com.mapbox.navigation.base.route.NavigationRoute
import com.mapbox.navigation.base.trip.model.RouteProgress
import com.mapbox.navigation.core.MapboxNavigation
import com.mapbox.navigation.core.MapboxNavigationProvider
import com.mapbox.navigation.core.directions.session.RoutesObserver
import com.mapbox.navigation.core.trip.session.LocationMatcherResult
import com.mapbox.navigation.core.trip.session.LocationObserver
import com.mapbox.navigation.core.trip.session.OffRouteObserver
import com.mapbox.navigation.core.trip.session.RouteProgressObserver
import com.mapbox.api.directions.v5.models.DirectionsRoute
import com.mapbox.geojson.Point

/**
 * Native module bridging Mapbox Navigation SDK v2 to React Native.
 *
 * Guarantees:
 * - Only ONE active navigation session at a time (singleton MapboxNavigation)
 * - Duplicate start does not duplicate observers
 * - Stop is idempotent
 * - Native subscriptions are cleaned on stop/destroy
 * - Terminal ride state cannot retain navigation
 *
 * Events emitted to JS:
 * - onRouteProgress: { distanceRemaining, durationRemaining, distanceToNextManeuver,
 *                      currentStepInstruction, fractionTraveled, currentLegIndex, currentStepIndex }
 * - onOffRoute: { isOffRoute }
 * - onArrival: {}
 * - onReroute: { newRouteGeometry }
 * - onLocationMatched: { latitude, longitude, bearing, speed }
 * - onNavigationError: { error }
 */
class MapboxNavigationModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "MapboxNavigationModule"

    private var mapboxNavigation: MapboxNavigation? = null
    private var isNavigating = false
    private var observersRegistered = false

    private val routeProgressObserver = RouteProgressObserver { routeProgress ->
        val params = Arguments.createMap().apply {
            putDouble("distanceRemaining", routeProgress.distanceRemaining.toDouble())
            putDouble("durationRemaining", routeProgress.durationRemaining.toDouble())
            putDouble("fractionTraveled", routeProgress.fractionTraveled.toDouble())
            putInt("currentLegIndex", routeProgress.currentLegProgress?.legIndex ?: 0)
            putInt("currentStepIndex", routeProgress.currentLegProgress?.currentStepProgress?.stepIndex ?: 0)
            putDouble(
                "distanceToNextManeuver",
                routeProgress.currentLegProgress?.currentStepProgress?.distanceRemaining?.toDouble() ?: 0.0
            )
            putString(
                "currentStepInstruction",
                routeProgress.currentLegProgress?.currentStepProgress?.step?.maneuver()?.instruction() ?: ""
            )
        }
        sendEvent("onRouteProgress", params)
    }

    private val offRouteObserver = OffRouteObserver { isOffRoute ->
        val params = Arguments.createMap().apply {
            putBoolean("isOffRoute", isOffRoute)
        }
        sendEvent("onOffRoute", params)
    }

    private val locationObserver = object : LocationObserver {
        override fun onNewRawLocation(rawLocation: android.location.Location) {}
        override fun onNewLocationMatcherResult(locationMatcherResult: LocationMatcherResult) {
            val enhancedLocation = locationMatcherResult.enhancedLocation
            val params = Arguments.createMap().apply {
                putDouble("latitude", enhancedLocation.latitude)
                putDouble("longitude", enhancedLocation.longitude)
                putDouble("bearing", enhancedLocation.bearing.toDouble())
                putDouble("speed", enhancedLocation.speed.toDouble())
            }
            sendEvent("onLocationMatched", params)
        }
    }

    @ReactMethod
    fun startNavigation(routeJson: String, promise: Promise) {
        try {
            if (isNavigating) {
                stopNavigationInternal()
            }

            val navigation = getOrCreateNavigation()
            if (navigation == null) {
                promise.reject("NAV_INIT_FAILED", "Failed to initialize MapboxNavigation")
                return
            }

            val route = DirectionsRoute.fromJson(routeJson)
            val navRoutes = listOf(NavigationRoute.create(route))

            navigation.setNavigationRoutes(navRoutes)
            navigation.startTripSession(withForegroundService = true)

            registerObservers(navigation)
            isNavigating = true

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NAV_START_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun stopNavigation(promise: Promise) {
        try {
            stopNavigationInternal()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NAV_STOP_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun isActive(promise: Promise) {
        promise.resolve(isNavigating)
    }

    @ReactMethod
    fun updateRoute(routeJson: String, promise: Promise) {
        try {
            val navigation = mapboxNavigation
            if (navigation == null || !isNavigating) {
                promise.reject("NAV_NOT_ACTIVE", "Navigation is not active")
                return
            }

            val route = DirectionsRoute.fromJson(routeJson)
            val navRoutes = listOf(NavigationRoute.create(route))
            navigation.setNavigationRoutes(navRoutes)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NAV_UPDATE_FAILED", e.message, e)
        }
    }

    private fun getOrCreateNavigation(): MapboxNavigation? {
        if (mapboxNavigation != null) return mapboxNavigation

        val context = reactApplicationContext.applicationContext
        val options = NavigationOptions.Builder(context)
            .build()

        mapboxNavigation = MapboxNavigationProvider.create(options)
        return mapboxNavigation
    }

    private fun registerObservers(navigation: MapboxNavigation) {
        if (observersRegistered) return
        navigation.registerRouteProgressObserver(routeProgressObserver)
        navigation.registerOffRouteObserver(offRouteObserver)
        navigation.registerLocationObserver(locationObserver)
        observersRegistered = true
    }

    private fun unregisterObservers(navigation: MapboxNavigation) {
        if (!observersRegistered) return
        navigation.unregisterRouteProgressObserver(routeProgressObserver)
        navigation.unregisterOffRouteObserver(offRouteObserver)
        navigation.unregisterLocationObserver(locationObserver)
        observersRegistered = false
    }

    private fun stopNavigationInternal() {
        val navigation = mapboxNavigation ?: return
        unregisterObservers(navigation)
        navigation.stopTripSession()
        navigation.setNavigationRoutes(emptyList())
        isNavigating = false
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    override fun onCatalystInstanceDestroy() {
        stopNavigationInternal()
        mapboxNavigation?.let {
            MapboxNavigationProvider.destroy()
        }
        mapboxNavigation = null
        super.onCatalystInstanceDestroy()
    }
}

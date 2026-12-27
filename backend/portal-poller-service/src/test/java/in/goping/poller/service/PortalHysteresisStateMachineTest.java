package in.goping.poller.service;

import in.goping.events.PortalHealthStatus;
import in.goping.poller.service.PortalHysteresisStateMachine.HysteresisState;
import in.goping.poller.service.PortalHysteresisStateMachine.TransitionResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PortalHysteresisStateMachineTest {

    private final PortalHysteresisStateMachine machine =
            new PortalHysteresisStateMachine(1000, 3, 2, 3);

    @Test
    @DisplayName("Requires 3 consecutive failures before transitioning to DOWN (anti-flapping)")
    void shouldEnterDownOnlyAfterThreeConsecutiveFailures() {
        HysteresisState start = new HysteresisState(PortalHealthStatus.UP, 0, 5);

        TransitionResult fail1 = machine.evaluate(start, false, 0);
        assertThat(fail1.nextState().status()).isEqualTo(PortalHealthStatus.DEGRADED);
        assertThat(fail1.nextState().consecutiveFailures()).isEqualTo(1);
        assertThat(fail1.statusChanged()).isTrue();
        assertThat(fail1.eventType()).isEqualTo("PORTAL_STATUS_CHANGED");

        TransitionResult fail2 = machine.evaluate(fail1.nextState(), false, 0);
        assertThat(fail2.nextState().status()).isEqualTo(PortalHealthStatus.DEGRADED);
        assertThat(fail2.nextState().consecutiveFailures()).isEqualTo(2);
        assertThat(fail2.statusChanged()).isFalse();
        assertThat(fail2.eventType()).isEqualTo("PORTAL_HEARTBEAT");

        TransitionResult fail3 = machine.evaluate(fail2.nextState(), false, 0);
        assertThat(fail3.nextState().status()).isEqualTo(PortalHealthStatus.DOWN);
        assertThat(fail3.nextState().consecutiveFailures()).isEqualTo(3);
        assertThat(fail3.statusChanged()).isTrue();
        assertThat(fail3.eventType()).isEqualTo("PORTAL_OUTAGE_DETECTED");
    }

    @Test
    @DisplayName("Requires 2 healthy probes to enter RECOVERED and 3 to stabilize to UP")
    void shouldRecoverAndStabilizeGradually() {
        HysteresisState down = new HysteresisState(PortalHealthStatus.DOWN, 4, 0);

        TransitionResult ok1 = machine.evaluate(down, true, 320);
        assertThat(ok1.nextState().status()).isEqualTo(PortalHealthStatus.DOWN);
        assertThat(ok1.nextState().consecutiveSuccesses()).isEqualTo(1);
        assertThat(ok1.statusChanged()).isFalse();

        TransitionResult ok2 = machine.evaluate(ok1.nextState(), true, 290);
        assertThat(ok2.nextState().status()).isEqualTo(PortalHealthStatus.RECOVERED);
        assertThat(ok2.nextState().consecutiveSuccesses()).isEqualTo(2);
        assertThat(ok2.statusChanged()).isTrue();
        assertThat(ok2.eventType()).isEqualTo("PORTAL_RECOVERED");

        TransitionResult ok3 = machine.evaluate(ok2.nextState(), true, 240);
        assertThat(ok3.nextState().status()).isEqualTo(PortalHealthStatus.UP);
        assertThat(ok3.statusChanged()).isTrue();
        assertThat(ok3.eventType()).isEqualTo("PORTAL_STATUS_CHANGED");
    }

    @Test
    @DisplayName("High latency healthy probe transitions UP to DEGRADED without counting as outage failure")
    void shouldMarkSlowHealthyProbeDegraded() {
        HysteresisState up = new HysteresisState(PortalHealthStatus.UP, 0, 2);

        TransitionResult slow = machine.evaluate(up, true, 1450);
        assertThat(slow.nextState().status()).isEqualTo(PortalHealthStatus.DEGRADED);
        assertThat(slow.nextState().consecutiveFailures()).isZero();
        assertThat(slow.statusChanged()).isTrue();
    }

    @Test
    @DisplayName("Healthy probe interrupts consecutive failure count and avoids false DOWN")
    void shouldResetFailureCountOnHealthyProbe() {
        HysteresisState initial = new HysteresisState(PortalHealthStatus.UP, 0, 0);
        TransitionResult f1 = machine.evaluate(initial, false, 0);
        TransitionResult f2 = machine.evaluate(f1.nextState(), false, 0);
        TransitionResult recovered = machine.evaluate(f2.nextState(), true, 280);

        assertThat(recovered.nextState().status()).isEqualTo(PortalHealthStatus.UP);
        assertThat(recovered.nextState().consecutiveFailures()).isZero();
        assertThat(recovered.nextState().consecutiveSuccesses()).isEqualTo(1);
    }
}

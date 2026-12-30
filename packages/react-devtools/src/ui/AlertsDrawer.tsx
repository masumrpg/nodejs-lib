import type { DevToolsStrings } from "../core/i18n";
import type { DevToolsApi } from "../types";
import { formatTime } from "../utils/format";
import { markScanIgnored } from "../utils/scan-ignore";
import { IconBell, IconCheck, IconClose, IconTrash } from "./icons";
import { Badge, EmptyState, IconButton } from "./primitives";

export function AlertsDrawer(props: {
  api: DevToolsApi;
  strings: DevToolsStrings;
  onClose: () => void;
}) {
  markScanIgnored(props);
  const { api, strings, onClose } = props;
  const unreadCount = api.alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="dt-drawer-backdrop" onClick={onClose}>
      <div
        className="dt-drawer"
        role="region"
        aria-label={strings.alerts.title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dt-drawer-head">
          <div className="dt-section-title">
            <IconBell size={13} />
            {strings.alerts.title}
            {unreadCount > 0 ? (
              <Badge tone="danger">{unreadCount}</Badge>
            ) : null}
          </div>
          <div className="dt-inline-actions">
            <IconButton
              label={strings.actions.acknowledgeAll}
              onClick={api.controls.acknowledgeAlerts}
              disabled={unreadCount === 0}
            >
              <IconCheck size={13} />
            </IconButton>
            <IconButton
              label={strings.actions.clear}
              onClick={api.controls.clearAlerts}
              disabled={api.alerts.length === 0}
            >
              <IconTrash size={13} />
            </IconButton>
            <IconButton label={strings.actions.close} onClick={onClose}>
              <IconClose size={13} />
            </IconButton>
          </div>
        </div>

        <div className="dt-drawer-body">
          {api.alerts.length === 0 ? (
            <EmptyState
              icon={<IconBell size={16} />}
              title={strings.alerts.empty}
              hint={strings.alerts.emptyHint}
            />
          ) : (
            <div className="dt-list">
              {api.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="dt-alert-row"
                  data-tone={alert.severity}
                  data-read={alert.acknowledged}
                >
                  <div className="dt-comp-meta">
                    <span className="dt-dot" aria-hidden="true" />
                    <Badge tone={alert.severity}>{alert.metric}</Badge>
                    <span className="dt-console-time">
                      {formatTime(alert.timestamp)}
                    </span>
                    <span className="dt-route-pill" title={alert.route}>
                      {alert.route}
                    </span>
                  </div>
                  <div style={{ fontSize: 11 }}>{alert.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

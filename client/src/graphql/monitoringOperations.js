import { gql } from '@apollo/client';

// Admin Monitoring page (site admins only).

export const GET_MONITOR_OVERVIEW = gql`
  query MonitorOverview($days: Int) {
    monitorOverview(days: $days) {
      totals {
        totalUsers
        activeToday
        active7d
        active30d
        visitsToday
        openIssues
      }
      days {
        day
        signups
        boards
        grEvents
        cfEvents
        bsEvents
        draftRooms
        groupDashboards
        whodunnitCases
        activeUsers
        visits
        clientErrors
        serverErrors
        slowRequests
      }
    }
  }
`;

const ISSUE_FIELDS = `
  id
  source
  name
  message
  stack
  operation
  lastUrl
  lastUserAgent
  lastUserId
  lastUserName
  count
  firstSeenAt
  lastSeenAt
  resolvedAt
  lastDurationMs
  maxDurationMs
  trend
`;

export const GET_MONITOR_ISSUES = gql`
  query MonitorIssues($source: String, $status: String, $limit: Int) {
    monitorIssues(source: $source, status: $status, limit: $limit) {
      ${ISSUE_FIELDS}
    }
  }
`;

export const RESOLVE_MONITOR_ISSUE = gql`
  mutation ResolveMonitorIssue($id: ID!, $resolved: Boolean!) {
    resolveMonitorIssue(id: $id, resolved: $resolved) {
      ${ISSUE_FIELDS}
    }
  }
`;

export const DELETE_MONITOR_ISSUE = gql`
  mutation DeleteMonitorIssue($id: ID!) {
    deleteMonitorIssue(id: $id)
  }
`;

export const GET_MONITOR_SUPPORT_FUNNEL = gql`
  query MonitorSupportFunnel($days: Int) {
    monitorSupportFunnel(days: $days) {
      totals {
        visits
        linkClicks
        views
        payClicks
      }
      days {
        day
        visits
        linkClicks
        views
        payClicks
      }
      placements {
        placement
        linkClicks
        views
        payClicks
      }
      payMethods {
        method
        clicks
      }
    }
  }
`;

export const GET_MONITOR_KOFI_TIPS = gql`
  query MonitorKofiTips($limit: Int) {
    monitorKofiTips(limit: $limit) {
      id
      publicName
      amount
      currency
      type
      isSubscription
      hidden
      channel
      manual
      receivedAt
    }
  }
`;

export const ADD_MANUAL_TIP = gql`
  mutation AddManualTip($input: ManualTipInput!) {
    addManualTip(input: $input) {
      id
      publicName
      amount
      currency
      type
      isSubscription
      hidden
      channel
      manual
      receivedAt
    }
  }
`;

export const DELETE_MANUAL_TIP = gql`
  mutation DeleteManualTip($id: ID!) {
    deleteManualTip(id: $id)
  }
`;

export const SET_KOFI_TIP_HIDDEN = gql`
  mutation SetKofiTipHidden($id: ID!, $hidden: Boolean!) {
    setKofiTipHidden(id: $id, hidden: $hidden) {
      id
      hidden
    }
  }
`;

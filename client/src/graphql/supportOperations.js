import { gql } from '@apollo/client';

// Public monthly Ko-fi support meter (nav banner).
export const GET_SUPPORT_PROGRESS = gql`
  query SupportProgress {
    supportProgress {
      month
      raised
      goal
      currency
      percent
    }
  }
`;

// Public: last few tips from Ko-fi supporters who chose to be public.
export const GET_RECENT_TIPS = gql`
  query RecentTips {
    recentTips {
      id
      name
      amount
      currency
      isSubscription
      receivedAt
    }
  }
`;

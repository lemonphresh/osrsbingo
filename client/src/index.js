import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/700.css';
import '@fontsource/raleway/400.css';
import '@fontsource/raleway/600.css';
import '@fontsource/raleway/800.css';
// Spoopy Halloween event fonts
import '@fontsource/eater/400.css';
import '@fontsource/creepster/400.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
// A Gielinor Whodunnit event fonts — Caveat for scribbled marginalia
import '@fontsource/caveat/400.css';
import '@fontsource/caveat/700.css';
import { ChakraProvider } from '@chakra-ui/react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { setContext } from '@apollo/client/link/context';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';
import { getMainDefinition } from '@apollo/client/utilities';
import { ApolloClient, ApolloProvider, HttpLink, InMemoryCache, split } from '@apollo/client';

import routes from './routes';
import theme from './theme';
import { ToastProvider } from './providers/ToastProvider';
import ChunkErrorBoundary from './atoms/ChunkErrorBoundary';
import { installErrorReporter } from './utils/errorReporter';
import { noteSession } from './utils/supportTracking';

const httpUrl = process.env.REACT_APP_SERVER_URL
  ? `${process.env.REACT_APP_SERVER_URL}/graphql`
  : '/graphql';

const wsUrl = process.env.REACT_APP_SERVER_URL
  ? `${process.env.REACT_APP_SERVER_URL.replace(/^http/, 'ws')}/graphql`
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/graphql`;

const httpLink = new HttpLink({ uri: httpUrl, credentials: 'include' });

const wsLink = new GraphQLWsLink(
  createClient({
    url: wsUrl,
    connectionParams: () => {
      const token = localStorage.getItem('authToken');
      return {
        authorization: token ? `Bearer ${token}` : '',
      };
    },
  })
);

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('authToken');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

const splitLink = split(
  ({ query }) => {
    const definition = getMainDefinition(query);
    return definition.kind === 'OperationDefinition' && definition.operation === 'subscription';
  },
  wsLink,
  authLink.concat(httpLink)
);

const client = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache({
    typePolicies: {
      BSEvent:          { keyFields: ['eventId'] },
      BSTeam:           { keyFields: ['teamId'] },
      BSTask:           { keyFields: ['taskId'] },
      BSShipTemplate:   { keyFields: ['templateId'] },
      BSBoard:          { keyFields: ['boardId'] },
      BSShipPlacement:  { keyFields: ['placementId'] },
      BSTile:           { keyFields: ['tileId'] },
      BSShotLog:        { keyFields: ['shotId'] },
      BSProposal:       { keyFields: ['proposalId'] },
      BSSkipProposal:   { keyFields: ['proposalId'] },
    },
  }),
});

installErrorReporter();
noteSession();

const router = createBrowserRouter(routes);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ChunkErrorBoundary>
      <ApolloProvider client={client}>
        <ChakraProvider theme={theme} initialColorMode={theme.config.initialColorMode}>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </ChakraProvider>
      </ApolloProvider>
    </ChunkErrorBoundary>
  </React.StrictMode>
);

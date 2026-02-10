package main

import (
	"fmt"
	"net"
	"net/http"
	"strings"
	"testing"

	"blobcache.io/blobcache/src/bchttp"
	"blobcache.io/blobcache/src/bclocal"
	"blobcache.io/blobcache/src/blobcache"
	"blobcache.io/blobcache/src/blobcache/blobcachetests"
	"github.com/stretchr/testify/require"
	"golang.org/x/sync/errgroup"
)

// TestAPI ensures that the blobcache API works when mounted
// on an arbitrary prefix
func TestAPI(t *testing.T) {
	blobcachetests.ServiceAPI(t, func(t testing.TB) blobcache.Service {
		bc := bclocal.NewTestService(t)

		routePref := "/test-route/"
		eg := errgroup.Group{}
		t.Cleanup(func() {
			eg.Wait()
		})

		srv := Server{routes: []Route{newAPIRoute(routePref, bc)}}
		lis, err := net.Listen("tcp", ":0")
		require.NoError(t, err)
		t.Cleanup(func() {
			lis.Close()
		})
		eg.Go(func() error {
			return http.Serve(lis, &srv)
		})

		apiBase := fmt.Sprintf("http://%s%s", lis.Addr(), strings.TrimSuffix(routePref, "/"))
		t.Log("serving at", apiBase)
		c := bchttp.NewClient(http.DefaultClient, apiBase)
		return c
	})
}

// TestGLFS creates a test service, creates a new volume.
// stores a GLFS root containing a file `a.txt` with a test string as content.
//
// Then creates a Server with the following routes:
// - /route1/ => <the handle of the GLFS volume>
//
// Then a.txt is read using the regular http.Get function
// and the contents are expected to match the test string.
func TestGLFS(t *testing.T) {

}

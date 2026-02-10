package main

import (
	"fmt"
	"net/netip"
	"strings"

	bcclient "blobcache.io/blobcache/client/go"
	"blobcache.io/blobcache/src/schema/bcns"
	"go.brendoncarroll.net/star"
)

func main() {
	star.Main(rootCmd)
}

var rootCmd = star.Command{
	Flags: map[string]star.Flag{
		"fs":   fsParam,
		"glfs": glfsParam,
		"api":  apiParam,
	},
	Pos: []star.Positional{addrParam},
	F: func(c star.Context) error {
		hc := bcclient.NewClientFromEnv()
		ep, err := hc.Endpoint(c)
		if err != nil {
			return err
		}
		ap := addrParam.Load(c)
		c.Printf("LOCAL BLOBCACHE NODE:\n")
		c.Printf("%v\n\n", ep)
		c.Printf("serving at http://%v \n", ap)
		return nil
	},
}

type localMountSpec struct {
	Path string
	InFS string
}

type mountSpec struct {
	Path   string
	Volume bcns.ObjectExpr
}

var glfsParam = star.Repeated[mountSpec]{
	Parse: func(s string) (mountSpec, error) {
		parts := strings.Split(s, ":")
		if len(parts) != 2 {
			return mountSpec{}, fmt.Errorf("invalid mount spec: %s", s)
		}
		expr, err := bcns.ParseObjectish(parts[1])
		if err != nil {
			return mountSpec{}, fmt.Errorf("invalid mount spec: %w", err)
		}
		return mountSpec{
			Path:   parts[0],
			Volume: expr,
		}, nil
	},
}

var addrParam = star.Required[netip.AddrPort]{
	ID:       "addr",
	Parse:    netip.ParseAddrPort,
	ShortDoc: "the address to listen on",
}

var fsParam = star.Repeated[localMountSpec]{
	ID:       "fs",
	ShortDoc: "serve files from the local filesystem",
	Parse: func(s string) (localMountSpec, error) {
		parts := strings.Split(s, ":")
		if len(parts) != 2 {
			return localMountSpec{}, fmt.Errorf("invalid mount spec: %s", s)
		}
		return localMountSpec{
			Path: parts[0],
			InFS: parts[1],
		}, nil
	},
}

var apiParam = star.Repeated[string]{
	ID:       "api",
	Parse:    star.ParseString,
	ShortDoc: "the route to put the Blobcache API on",
}

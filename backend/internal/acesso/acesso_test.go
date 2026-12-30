package acesso

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"io"
	"net/http/httptest"
	"testing"
)

type testConnector struct{ roles []string }

func (c testConnector) Connect(context.Context) (driver.Conn, error) { return testConn{c.roles}, nil }
func (c testConnector) Driver() driver.Driver                        { return testDriver{} }

type testDriver struct{}

func (testDriver) Open(string) (driver.Conn, error) { return nil, driver.ErrSkip }

type testConn struct{ roles []string }

func (testConn) Prepare(string) (driver.Stmt, error) { return nil, driver.ErrSkip }
func (testConn) Close() error                        { return nil }
func (testConn) Begin() (driver.Tx, error)           { return nil, driver.ErrSkip }
func (c testConn) QueryContext(_ context.Context, _ string, _ []driver.NamedValue) (driver.Rows, error) {
	return &testRows{roles: c.roles}, nil
}

type testRows struct{ roles []string }

func (*testRows) Columns() []string { return []string{"papel"} }
func (*testRows) Close() error      { return nil }
func (r *testRows) Next(dest []driver.Value) error {
	if len(r.roles) == 0 {
		return io.EOF
	}
	if r.roles[0] != "" {
		dest[0] = r.roles[0]
	} else {
		dest[0] = nil
	}
	r.roles = r.roles[1:]
	return nil
}

func TestRequire(t *testing.T) {
	for _, tc := range []struct {
		name, id        string
		roles, required []string
		status          int
	}{
		{"sem vínculo", "1", nil, nil, 403},
		{"papel negado", "1", []string{"aluno"}, []string{"admin"}, 403},
		{"papel aceito", "1", []string{"aluno", "admin"}, []string{"admin"}, 200},
		{"vínculo sem papel", "1", []string{""}, nil, 403},
		{"vínculo ativo", "1", []string{"aluno"}, nil, 200},
		{"id inválido", "0", nil, nil, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := sql.OpenDB(testConnector{tc.roles})
			defer db.Close()
			r := httptest.NewRequest("GET", "/", nil)
			r.SetPathValue("id", tc.id)
			r = r.WithContext(withUser(r.Context(), 42))
			rec := httptest.NewRecorder()
			academia, usuario, ok := Require(rec, r, db, tc.required...)
			if tc.status == 200 {
				if !ok || academia != 1 || usuario != 42 {
					t.Fatalf("acesso negado: %d", rec.Code)
				}
			} else if ok || rec.Code != tc.status {
				t.Fatalf("status = %d, ok = %v", rec.Code, ok)
			}
		})
	}
}

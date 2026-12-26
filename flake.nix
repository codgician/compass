{
  description = "Goals, principles, facts, decisions and specs that coding agents read, update and check";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      inherit (nixpkgs) lib;
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      forAllSystems = f: lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
      manifest = lib.importJSON ./skills/compass/package.json;
    in
    {
      # `nix run` installs Compass into the current repository, which then runs its own copy.
      packages = forAllSystems (pkgs: {
        default = pkgs.writeShellApplication {
          name = "compass-install";
          runtimeInputs = [ pkgs.nodejs_24 ];
          runtimeEnv.COMPASS_COMMIT = self.shortRev or self.dirtyShortRev or "unknown";
          text = ''exec node ${
            lib.fileset.toSource {
              root = ./.;
              fileset = lib.fileset.unions [
                ./install.mts
                ./skills
              ];
            }
          }/install.mts "$@"'';
          meta = {
            inherit (manifest) description homepage;
            license = lib.licenses.mit;
          };
        };
      });

      checks = forAllSystems (pkgs: {
        package = self.packages.${pkgs.stdenv.hostPlatform.system}.default;
        tests =
          pkgs.runCommand "compass-tests"
            {
              nativeBuildInputs = [
                pkgs.gitMinimal
                pkgs.nodejs_24
              ];
            }
            ''
              cp -r ${self} source
              chmod -R u+w source
              cd source
              npm test
              touch "$out"
            '';
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell { packages = [ pkgs.nodejs_24 ]; };
      });
    };
}

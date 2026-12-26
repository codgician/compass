{
  description = "Goals, principles, facts, decisions and specs that coding agents read, update and check";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
      manifest = builtins.fromJSON (builtins.readFile ./skills/compass/package.json);
    in
    {
      # For `nix run`, to set up a repository. Repositories then run their own copy.
      packages = forAllSystems (pkgs: {
        default = pkgs.stdenvNoCC.mkDerivation {
          pname = manifest.name;
          inherit (manifest) version;
          src = ./skills/compass;

          nativeBuildInputs = [ pkgs.makeWrapper ];
          dontConfigure = true;
          dontBuild = true;
          # `init` copies these files into repositories, so they must not refer to the Nix store.
          dontPatchShebangs = true;

          installPhase = ''
            runHook preInstall

            mkdir -p "$out/bin" "$out/share"
            cp -r . "$out/share/compass"
            makeWrapper "$out/share/compass/scripts/compass" "$out/bin/compass" \
              --prefix PATH : ${pkgs.lib.makeBinPath [ pkgs.nodejs_24 ]}

            runHook postInstall
          '';

          meta = {
            inherit (manifest) description homepage;
            license = pkgs.lib.licenses.mit;
            mainProgram = "compass";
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

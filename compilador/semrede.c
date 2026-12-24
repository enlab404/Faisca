/* Tira a rede do programa seguinte: qualquer tentativa de abrir uma conexão falha.
   Vale mesmo quando o contêiner tem internet, como no Render. Uso: semrede programa argumentos... */
#include <errno.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <unistd.h>
#if defined(__x86_64__)
#define ARQ AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define ARQ AUDIT_ARCH_AARCH64
#endif
#define NEGA(n) BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, (n), 0, 1), BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | EPERM)
int main(int c, char **v) {
  struct sock_filter f[] = {
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch)),
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ARQ, 1, 0), BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
    BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
#if defined(__x86_64__)
    BPF_JUMP(BPF_JMP | BPF_JGE | BPF_K, 0x40000000, 0, 1), BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
#endif
    NEGA(__NR_socket), NEGA(__NR_socketpair), NEGA(__NR_connect), NEGA(__NR_io_uring_setup), NEGA(__NR_ptrace),
    NEGA(__NR_process_vm_readv), NEGA(__NR_process_vm_writev), NEGA(__NR_pidfd_getfd),
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
  };
  struct sock_fprog p = { sizeof f / sizeof *f, f };
  if (c < 2) return 2;
  if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) || prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &p)) { perror("semrede"); return 3; }
  execvp(v[1], v + 1);
  perror(v[1]);
  return 127;
}
